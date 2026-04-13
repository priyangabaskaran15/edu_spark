import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  getDocs,
  addDoc,
  deleteDoc,
  Timestamp,
  onSnapshot
} from "firebase/firestore";
import { db, auth } from "../firebase";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  if (errorMessage.includes('Missing or insufficient permissions')) {
    window.dispatchEvent(new CustomEvent('firestore-permission-error'));
  }

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const firestoreService = {
  // Learning Paths
  async saveLearningPath(goal: string, steps: any[]) {
    if (!auth.currentUser) return;
    const path = "learningPaths";
    try {
      const pathRef = collection(db, path);
      await addDoc(pathRef, {
        uid: auth.currentUser.uid,
        goal,
        steps,
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateLearningPath(pathId: string, data: any) {
    if (!auth.currentUser) return;
    const path = `learningPaths/${pathId}`;
    try {
      const docRef = doc(db, "learningPaths", pathId);
      await updateDoc(docRef, data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteLearningPath(pathId: string) {
    if (!auth.currentUser) return;
    const path = `learningPaths/${pathId}`;
    try {
      const docRef = doc(db, "learningPaths", pathId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async getLearningPaths() {
    if (!auth.currentUser) return [];
    const path = "learningPaths";
    try {
      const q = query(collection(db, path), where("uid", "==", auth.currentUser.uid));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Analytics
  async updateAnalytics(data: any) {
    if (!auth.currentUser) return;
    const path = `analytics/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "analytics", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        await updateDoc(docRef, data);
      } else {
        await setDoc(docRef, { uid: auth.currentUser.uid, ...data });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getAnalytics() {
    if (!auth.currentUser) return null;
    const path = `analytics/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "analytics", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data() : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  // Achievements
  async updateAchievements(points: number, streak: number, newBadge?: any) {
    if (!auth.currentUser) return;
    const path = `achievements/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "achievements", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const current = docSnap.data();
        const badges = current.badges || [];
        if (newBadge) badges.push(newBadge);
        await updateDoc(docRef, { points, streak, badges });
      } else {
        await setDoc(docRef, { 
          uid: auth.currentUser.uid, 
          points, 
          streak, 
          badges: newBadge ? [newBadge] : [] 
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getAchievements() {
    if (!auth.currentUser) return null;
    const path = `achievements/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "achievements", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data() : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  // Chat History
  async saveChatMessage(role: 'user' | 'assistant', content: string) {
    if (!auth.currentUser) return;
    const path = `chatHistory/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "chatHistory", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      const newMessage = { role, content, timestamp: new Date().toISOString() };
      if (docSnap.exists()) {
        const messages = docSnap.data().messages || [];
        messages.push(newMessage);
        await updateDoc(docRef, { messages });
      } else {
        await setDoc(docRef, { uid: auth.currentUser.uid, messages: [newMessage] });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getChatHistory() {
    if (!auth.currentUser) return [];
    const path = `chatHistory/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "chatHistory", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data().messages : [];
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async clearChatHistory() {
    if (!auth.currentUser) return;
    const path = `chatHistory/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "chatHistory", auth.currentUser.uid);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Study Plan
  async saveStudyPlan(schedule: any[]) {
    if (!auth.currentUser) return;
    const path = `studyPlans/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "studyPlans", auth.currentUser.uid);
      await setDoc(docRef, { uid: auth.currentUser.uid, schedule });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteStudyPlan() {
    if (!auth.currentUser) return;
    const path = `studyPlans/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "studyPlans", auth.currentUser.uid);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async getStudyPlan() {
    if (!auth.currentUser) return null;
    const path = `studyPlans/${auth.currentUser.uid}`;
    try {
      const docRef = doc(db, "studyPlans", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data().schedule : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  // User Progress
  async markLessonCompleted(courseId: string, lessonId: string) {
    if (!auth.currentUser) return;
    const path = `userProgress/${auth.currentUser.uid}_${courseId}`;
    try {
      const docRef = doc(db, "userProgress", `${auth.currentUser.uid}_${courseId}`);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        const completedLessons = data.completedLessons || [];
        if (!completedLessons.includes(lessonId)) {
          completedLessons.push(lessonId);
          await updateDoc(docRef, { completedLessons, lastAccessed: new Date().toISOString() });
          return completedLessons;
        }
        return completedLessons;
      } else {
        const completedLessons = [lessonId];
        await setDoc(docRef, {
          uid: auth.currentUser.uid,
          courseId,
          completedLessons,
          lastAccessed: new Date().toISOString()
        });
        return completedLessons;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async getProgress(courseId: string) {
    if (!auth.currentUser) return null;
    const path = `userProgress/${auth.currentUser.uid}_${courseId}`;
    try {
      const docRef = doc(db, "userProgress", `${auth.currentUser.uid}_${courseId}`);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data() : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async resetCourseProgress(courseId: string) {
    if (!auth.currentUser) return;
    const path = `userProgress/${auth.currentUser.uid}_${courseId}`;
    try {
      const docRef = doc(db, "userProgress", `${auth.currentUser.uid}_${courseId}`);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async syncUser(user: any) {
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || 'Student',
          photoURL: user.photoURL,
          role: 'student',
          createdAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        });
      } else {
        await updateDoc(userRef, {
          lastLogin: new Date().toISOString()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
};
