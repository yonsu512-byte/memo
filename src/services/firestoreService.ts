import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getTodayISO } from '../lib/dates';
import {
  validateAndSanitizeExchange,
  validateAndSanitizePerson,
  validateAndSanitizePlan,
} from '../lib/validation';
import {
  ExchangeFormValues,
  ExchangeRecord,
  FIELD_LIMITS,
  PersonFormValues,
  PersonRecord,
  PlanItemRecord,
  PlanKind,
} from '../types/models';

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || '사용자')
    .trim()
    .slice(0, FIELD_LIMITS.displayNameMax);
  const email = user.email ? user.email.trim().slice(0, FIELD_LIMITS.emailMax) : undefined;
  const photoURL = user.photoURL ? user.photoURL.trim().slice(0, FIELD_LIMITS.photoURLMax) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) payload.email = email;
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
      return;
    }

    const existing = snap.data();
    const updatePayload: Record<string, unknown> = {};
    if (existing.displayName !== displayName) updatePayload.displayName = displayName;
    if (email && existing.email !== email) updatePayload.email = email;
    if (photoURL && existing.photoURL !== photoURL) updatePayload.photoURL = photoURL;

    if (Object.keys(updatePayload).length > 0) {
      updatePayload.updatedAt = serverTimestamp();
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePeople(
  userId: string,
  onData: (people: PersonRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/people`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', userId),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PersonRecord, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
        return a.name.localeCompare(b.name, 'ko-KR');
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createPerson(
  userId: string,
  rawValues: PersonFormValues
): Promise<string> {
  const { data, error } = validateAndSanitizePerson(rawValues);
  if (error || !data) {
    throw new Error(error || '입력 내용을 확인해 주세요.');
  }

  const colPath = `users/${userId}/people`;
  const newRef = doc(collection(db, colPath));

  try {
    await setDoc(newRef, {
      ownerId: userId,
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${newRef.id}`);
  }
}

export async function updatePerson(
  userId: string,
  personId: string,
  rawValues: PersonFormValues
): Promise<void> {
  const { data, error } = validateAndSanitizePerson(rawValues);
  if (error || !data) {
    throw new Error(error || '입력 내용을 확인해 주세요.');
  }

  const docPath = `users/${userId}/people/${personId}`;
  try {
    await updateDoc(doc(db, docPath), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function togglePersonFavorite(
  userId: string,
  personId: string,
  isFavorite: boolean
): Promise<void> {
  const docPath = `users/${userId}/people/${personId}`;
  try {
    await updateDoc(doc(db, docPath), {
      isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function updatePersonMemos(
  userId: string,
  personId: string,
  improvements: string,
  togetherPlans: string
): Promise<void> {
  const docPath = `users/${userId}/people/${personId}`;
  try {
    await updateDoc(doc(db, docPath), {
      improvements: improvements.trim().slice(0, FIELD_LIMITS.improvementsMax),
      togetherPlans: togetherPlans.trim().slice(0, FIELD_LIMITS.togetherPlansMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deletePersonWithSubcollections(
  userId: string,
  personId: string
): Promise<void> {
  const personPath = `users/${userId}/people/${personId}`;
  const exchangesPath = `${personPath}/exchanges`;
  const plansPath = `${personPath}/plans`;

  try {
    const [exSnap, plSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, exchangesPath),
          where('ownerId', '==', userId),
          where('personId', '==', personId),
          limit(200)
        )
      ),
      getDocs(
        query(
          collection(db, plansPath),
          where('ownerId', '==', userId),
          where('personId', '==', personId),
          limit(200)
        )
      ),
    ]);

    const batch = writeBatch(db);
    exSnap.docs.forEach((d) => batch.delete(d.ref));
    plSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, personPath));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, personPath);
  }
}

export function subscribeExchanges(
  userId: string,
  personId: string,
  onData: (items: ExchangeRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/people/${personId}/exchanges`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', userId),
    where('personId', '==', personId),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExchangeRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ExchangeRecord, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createExchange(
  userId: string,
  personId: string,
  rawValues: ExchangeFormValues,
  currentLastContactDate: string
): Promise<string> {
  const { data, error } = validateAndSanitizeExchange(rawValues);
  if (error || !data) {
    throw new Error(error || '내역 입력 값을 확인해 주세요.');
  }

  const personPath = `users/${userId}/people/${personId}`;
  const colPath = `${personPath}/exchanges`;
  const newRef = doc(collection(db, colPath));

  try {
    const batch = writeBatch(db);
    batch.set(newRef, {
      ownerId: userId,
      personId,
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (!currentLastContactDate || data.date >= currentLastContactDate) {
      batch.update(doc(db, personPath), {
        lastContactDate: data.date,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${newRef.id}`);
  }
}

export async function updateExchange(
  userId: string,
  personId: string,
  exchangeId: string,
  rawValues: ExchangeFormValues
): Promise<void> {
  const { data, error } = validateAndSanitizeExchange(rawValues);
  if (error || !data) {
    throw new Error(error || '내역 입력 값을 확인해 주세요.');
  }

  const docPath = `users/${userId}/people/${personId}/exchanges/${exchangeId}`;
  try {
    await updateDoc(doc(db, docPath), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deleteExchange(
  userId: string,
  personId: string,
  exchangeId: string
): Promise<void> {
  const docPath = `users/${userId}/people/${personId}/exchanges/${exchangeId}`;
  try {
    await deleteDoc(doc(db, docPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export function subscribePlans(
  userId: string,
  personId: string,
  onData: (items: PlanItemRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/people/${personId}/plans`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', userId),
    where('personId', '==', personId),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PlanItemRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PlanItemRecord, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
        if (a.targetDate) return -1;
        if (b.targetDate) return 1;
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createPlanItem(
  userId: string,
  personId: string,
  kind: PlanKind,
  content: string,
  targetDate: string
): Promise<string> {
  const { data, error } = validateAndSanitizePlan(kind, content, targetDate);
  if (error || !data) {
    throw new Error(error || '내용을 입력해 주세요.');
  }

  const colPath = `users/${userId}/people/${personId}/plans`;
  const newRef = doc(collection(db, colPath));

  try {
    await setDoc(newRef, {
      ownerId: userId,
      personId,
      kind: data.kind,
      content: data.content,
      targetDate: data.targetDate,
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${newRef.id}`);
  }
}

export async function togglePlanItem(
  userId: string,
  personId: string,
  planId: string,
  completed: boolean
): Promise<void> {
  const docPath = `users/${userId}/people/${personId}/plans/${planId}`;
  try {
    await updateDoc(doc(db, docPath), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function updatePlanItem(
  userId: string,
  personId: string,
  planId: string,
  kind: PlanKind,
  content: string,
  targetDate: string,
  completed: boolean
): Promise<void> {
  const { data, error } = validateAndSanitizePlan(kind, content, targetDate);
  if (error || !data) {
    throw new Error(error || '내용을 입력해 주세요.');
  }

  const docPath = `users/${userId}/people/${personId}/plans/${planId}`;
  try {
    await updateDoc(doc(db, docPath), {
      kind: data.kind,
      content: data.content,
      targetDate: data.targetDate,
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deletePlanItem(
  userId: string,
  personId: string,
  planId: string
): Promise<void> {
  const docPath = `users/${userId}/people/${personId}/plans/${planId}`;
  try {
    await deleteDoc(doc(db, docPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function seedSamplePeople(userId: string): Promise<string> {
  const colPath = `users/${userId}/people`;
  const today = getTodayISO();

  const p1Ref = doc(collection(db, colPath));
  const p2Ref = doc(collection(db, colPath));
  const p3Ref = doc(collection(db, colPath));

  // Commit parents first so subcollection security rule `isParentPersonOwner` resolves cleanly.
  try {
    const parentBatch = writeBatch(db);
    parentBatch.set(p1Ref, {
      ownerId: userId,
      name: '김서연',
      phone: '010-4821-3910',
      address: '서울시 마포구 연남로 3길',
      birthDate: '1993-01-14',
      birthCalendar: 'solar',
      relationship: '친구',
      metDate: '2018-04-12',
      metContext: '성수동 북토크 모임에서 같은 테이블에 앉아 책 이야기를 나누며 알게 됨.',
      specialMemories:
        '드립 커피 중 산미 적은 에티오피아보다 고소한 브라질 원두를 선호함. 갑각류 알레르기가 있어 식당 예약 시 미리 확인 필요.',
      personality:
        '차분하고 경청을 잘하는 편. 겉으로는 조용하지만 가까운 사람에게는 유머 감각이 뛰어나고 약속 시간을 10분 일찍 지키는 성실한 스타일.',
      characterTags: ['경청형', '시간엄수', '차분함', '독서광'],
      improvements: '바쁜 시기에도 단답형으로만 답장하지 말고 안부를 한 줄 더 덧붙여 보내기.',
      togetherPlans: '봄이 오면 경의선 숲길 산책 후 조용한 찻집 들르기.',
      isFavorite: true,
      lastContactDate: today,
      avatarTone: 'emerald',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    parentBatch.set(p2Ref, {
      ownerId: userId,
      name: '박준호',
      phone: '010-7304-8821',
      address: '경기도 성남시 분당구 판교역로',
      birthDate: '1989-08-27',
      birthCalendar: 'solar',
      relationship: '직장·동료',
      metDate: '2022-09-01',
      metContext: '신규 제품 디자인 시스템 개편 프로젝트 협업 파트너로 처음 만남.',
      specialMemories:
        '말보다 정리된 문서와 요점을 먼저 보는 것을 좋아함. 등산과 흑백 필름 사진 촬영이 취미.',
      personality:
        '결단력이 있고 문제의 본질을 빠르게 짚어냄. 직설적으로 들릴 때도 있으나 실제로는 팀원을 세심히 챙기는 책임감 강한 리더형.',
      characterTags: ['논리적', '책임감', '실용주의', '필름사진'],
      improvements: '회의 전 핵심 결론 3줄을 미리 정리해서 공유하는 습관 유지하기.',
      togetherPlans: '하반기 주말에 북한산 둘레길 함께 걷고 국밥 먹기.',
      isFavorite: false,
      lastContactDate: '2026-11-18',
      avatarTone: 'slate',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    parentBatch.set(p3Ref, {
      ownerId: userId,
      name: '이미경',
      phone: '010-2190-6452',
      address: '부산시 수영구 광안해변로',
      birthDate: '1965-02-03',
      birthCalendar: 'lunar',
      relationship: '가족',
      metDate: '',
      metContext: '어머니',
      specialMemories:
        '아침에 따뜻한 보리차 드시는 것을 좋아하시고, 무릎 관절 때문에 계단이 많은 곳은 피해야 함. 국화보다 튤립과 프리지아를 좋아하심.',
      personality:
        '손이 크고 정이 많으심. 힘든 일이 있어도 먼저 말하지 않으셔서 표정과 말투를 세심하게 살필 필요가 있음.',
      characterTags: ['다정함', '부지런함', '배려심'],
      improvements: '주 1회 이상 급한 용무가 없어도 먼저 전화 드려 목소리 듣기.',
      togetherPlans: '날씨 따뜻해지면 남해로 1박 2일 조용한 가족 여행 다녀오기.',
      isFavorite: true,
      lastContactDate: '2026-12-20',
      avatarTone: 'amber',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await parentBatch.commit();

    const childBatch = writeBatch(db);
    const ex1 = doc(collection(db, `${colPath}/${p1Ref.id}/exchanges`));
    const ex2 = doc(collection(db, `${colPath}/${p1Ref.id}/exchanges`));
    const ex3 = doc(collection(db, `${colPath}/${p2Ref.id}/exchanges`));
    const ex4 = doc(collection(db, `${colPath}/${p3Ref.id}/exchanges`));

    childBatch.set(ex1, {
      ownerId: userId,
      personId: p1Ref.id,
      direction: 'received',
      category: 'gift',
      date: '2026-12-08',
      title: '핸드드립 원두 세트 선물 받음',
      detail: '생일 미리 축하한다며 직접 고른 브라질 산토스 원두 200g과 짧은 손편지를 건네줌.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    childBatch.set(ex2, {
      ownerId: userId,
      personId: p1Ref.id,
      direction: 'given',
      category: 'meal',
      date: today,
      title: '연남동 저녁 식사 대접',
      detail: '해산물 없는 파스타 집에서 식사하며 내년 이직 고민에 대한 이야기를 오래 나눔.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    childBatch.set(ex3, {
      ownerId: userId,
      personId: p2Ref.id,
      direction: 'received',
      category: 'help',
      date: '2026-11-18',
      title: '발표 자료 피드백 및 리허설 도움',
      detail: '임원 보고 전 밤늦게까지 스토리라인을 다듬어 주고 질의응답 예상 질문을 정리해 줌.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    childBatch.set(ex4, {
      ownerId: userId,
      personId: p3Ref.id,
      direction: 'given',
      category: 'gift',
      date: '2026-12-20',
      title: '겨울 캐시미어 목도리 전달',
      detail: '쌀쌀한 해안 산책하실 때 따뜻하게 두르실 수 있도록 연회색 목도리를 사드림.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const pl1 = doc(collection(db, `${colPath}/${p1Ref.id}/plans`));
    const pl2 = doc(collection(db, `${colPath}/${p1Ref.id}/plans`));
    const pl3 = doc(collection(db, `${colPath}/${p3Ref.id}/plans`));

    childBatch.set(pl1, {
      ownerId: userId,
      personId: p1Ref.id,
      kind: 'together',
      content: '새해 첫 주 서촌 독립서점 투어 및 전시 관람',
      targetDate: '2027-01-10',
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    childBatch.set(pl2, {
      ownerId: userId,
      personId: p1Ref.id,
      kind: 'improve',
      content: '상대방의 고민을 들을 때 성급히 해결책부터 제시하지 않기',
      targetDate: '',
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    childBatch.set(pl3, {
      ownerId: userId,
      personId: p3Ref.id,
      kind: 'improve',
      content: '매주 일요일 저녁 10분 안부 전화하기',
      targetDate: '',
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await childBatch.commit();
    return p1Ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, colPath);
  }
}

export async function importLocalDataToFirestore(
  userId: string,
  localData: {
    people: PersonRecord[];
    exchanges: Record<string, ExchangeRecord[]>;
    plans: Record<string, PlanItemRecord[]>;
  }
): Promise<number> {
  const colPath = `users/${userId}/people`;
  const idMap = new Map<string, string>();
  let importedCount = 0;

  try {
    // Commit parent people documents first in chunks so subcollection rules pass `isParentPersonOwner`.
    const peopleChunks: PersonRecord[][] = [];
    for (let i = 0; i < localData.people.length; i += 400) {
      peopleChunks.push(localData.people.slice(i, i + 400));
    }

    for (const chunk of peopleChunks) {
      const batch = writeBatch(db);
      for (const p of chunk) {
        const sanitized = validateAndSanitizePerson({
          name: p.name,
          phone: p.phone,
          address: p.address,
          birthDate: p.birthDate,
          birthCalendar: p.birthCalendar,
          relationship: p.relationship,
          metDate: p.metDate,
          metContext: p.metContext,
          specialMemories: p.specialMemories,
          personality: p.personality,
          characterTags: p.characterTags,
          improvements: p.improvements,
          togetherPlans: p.togetherPlans,
          isFavorite: p.isFavorite,
          lastContactDate: p.lastContactDate,
          avatarTone: p.avatarTone,
        });
        if (!sanitized.data) continue;
        const newRef = doc(collection(db, colPath));
        idMap.set(p.id, newRef.id);
        batch.set(newRef, {
          ownerId: userId,
          ...sanitized.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        importedCount += 1;
      }
      await batch.commit();
    }

    let currentBatch = writeBatch(db);
    let opCount = 0;
    const batches = [currentBatch];

    const queueOp = (apply: (b: ReturnType<typeof writeBatch>) => void) => {
      if (opCount >= 400) {
        currentBatch = writeBatch(db);
        batches.push(currentBatch);
        opCount = 0;
      }
      apply(currentBatch);
      opCount += 1;
    };

    for (const [oldPersonId, exList] of Object.entries(localData.exchanges)) {
      const newPersonId = idMap.get(oldPersonId);
      if (!newPersonId) continue;
      for (const ex of exList) {
        const sanitized = validateAndSanitizeExchange({
          direction: ex.direction,
          category: ex.category,
          date: ex.date,
          title: ex.title,
          detail: ex.detail,
        });
        if (!sanitized.data) continue;
        const ref = doc(collection(db, `${colPath}/${newPersonId}/exchanges`));
        queueOp((b) =>
          b.set(ref, {
            ownerId: userId,
            personId: newPersonId,
            ...sanitized.data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    for (const [oldPersonId, plList] of Object.entries(localData.plans)) {
      const newPersonId = idMap.get(oldPersonId);
      if (!newPersonId) continue;
      for (const pl of plList) {
        const sanitized = validateAndSanitizePlan(pl.kind, pl.content, pl.targetDate);
        if (!sanitized.data) continue;
        const ref = doc(collection(db, `${colPath}/${newPersonId}/plans`));
        queueOp((b) =>
          b.set(ref, {
            ownerId: userId,
            personId: newPersonId,
            kind: sanitized.data!.kind,
            content: sanitized.data!.content,
            targetDate: sanitized.data!.targetDate,
            completed: Boolean(pl.completed),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    if (opCount > 0 || batches.length > 1) {
      for (const b of batches) {
        await b.commit();
      }
    }

    return importedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, colPath);
  }
}

