import express from "express";
import dotenv from "dotenv";
dotenv.config();
console.log("Starting server.ts...");
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { Server } = require("socket.io");
import { collection, getDocs, getDoc, doc, setDoc, deleteDoc, query, where, addDoc, serverTimestamp } from "firebase/firestore";
import admin from 'firebase-admin';
import nodemailer from 'nodemailer';

try {
  admin.initializeApp();
  console.log("Firebase Admin initialized successfully.");
} catch (e) {
  console.error("Firebase Admin initialization failed:", e);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  try {
    const { db } = await import("./src/firebase.ts");
    const app = express();
    const httpServer = createServer(app);
    const io = new Server(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });
    const PORT = 3000;

    console.log(`NODE_ENV: ${process.env.NODE_ENV}`);

    app.use(express.json());

    // Request Logger
    app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
      next();
    });

    // Health Check
    app.get("/api/health", (req, res) => {
      res.json({ 
        status: "ok", 
        timestamp: new Date().toISOString(),
        smtpConfigured: !!(process.env.SMTP_USER && process.env.SMTP_PASS),
        smtpUser: process.env.SMTP_USER || "not set"
      });
    });

    // Test Route
    app.get("/api/test", (req, res) => {
      res.json({ message: "Server is reachable" });
    });

    app.get("/api/test-email", async (req, res) => {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        const info = await transporter.sendMail({
          from: process.env.EMAIL_FROM || '"App Support" <noreply@example.com>',
          to: process.env.SMTP_USER, // Send to self
          subject: 'Test Email',
          text: 'This is a test email.',
        });
        res.json({ success: true, message: "Test email sent successfully", info });
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message, stack: error.stack });
      }
    });

  // Real-time State (Socket.io)
  const roomStudents = new Map<string, Set<string>>();
  const roomMessages = new Map<string, any[]>();

  io.on("connection", (socket) => {
    socket.on("join-room", (roomId) => {
      socket.join(roomId);
      if (!roomStudents.has(roomId)) roomStudents.set(roomId, new Set());
      roomStudents.get(roomId)?.add(socket.id);
      io.to(roomId).emit("student-count", roomStudents.get(roomId)?.size || 0);
      socket.emit("previous-messages", roomMessages.get(roomId) || []);
    });

    socket.on("send-message", ({ roomId, message, user }) => {
      const newMessage = { id: Date.now().toString(), content: message, user, timestamp: new Date().toISOString() };
      if (!roomMessages.has(roomId)) roomMessages.set(roomId, []);
      roomMessages.get(roomId)?.push(newMessage);
      if (roomMessages.get(roomId)!.length > 50) roomMessages.get(roomId)?.shift();
      io.to(roomId).emit("new-message", newMessage);
    });

    socket.on("disconnecting", () => {
      for (const roomId of socket.rooms) {
        if (roomStudents.has(roomId)) {
          roomStudents.get(roomId)?.delete(socket.id);
          io.to(roomId).emit("student-count", roomStudents.get(roomId)?.size || 0);
        }
      }
    });
  });

  // RESTful APIs (Express + Firebase)
  app.get("/api/courses", async (req, res) => {
    console.log("GET /api/courses requested");
    try {
      const snapshot = await getDocs(collection(db, "courses"));
      console.log(`Fetching ${snapshot.size} courses from Firestore`);
      const courses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(courses);
    } catch (error) {
      console.error("Error fetching courses:", error);
      res.status(500).json({ error: "Failed to fetch courses", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/courses/:id", async (req, res) => {
    try {
      console.log(`Fetching course with ID: ${req.params.id}`);
      const docRef = doc(db, "courses", req.params.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        console.log(`Course found: ${data.title}`);
        res.json({ id: docSnap.id, ...data });
      } else {
        console.warn(`Course not found: ${req.params.id}`);
        res.status(404).json({ error: "Course not found" });
      }
    } catch (error) {
      console.error("Error fetching course details:", error);
      res.status(500).json({ error: "Failed to fetch course details", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/lessons/:courseId", async (req, res) => {
    try {
      console.log(`Fetching lessons for course ID: ${req.params.courseId}`);
      const q = query(collection(db, "lessons"), where("courseId", "==", req.params.courseId));
      const snapshot = await getDocs(q);
      const lessons = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      console.log(`Found ${lessons.length} lessons`);
      res.json(lessons.sort((a: any, b: any) => (a.order || 0) - (b.order || 0)));
    } catch (error) {
      console.error("Error fetching lessons:", error);
      res.status(500).json({ error: "Failed to fetch lessons" });
    }
  });

  app.get("/api/resources/:lessonId", async (req, res) => {
    try {
      const q = query(collection(db, "resources"), where("lessonId", "==", req.params.lessonId));
      const snapshot = await getDocs(q);
      const resources = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(resources);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch resources" });
    }
  });

  // New Resource Library APIs
  app.get("/api/resources", async (req, res) => {
    try {
      const snapshot = await getDocs(collection(db, "resources"));
      const resources = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(resources);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch all resources" });
    }
  });

  app.get("/api/resources/type/:type", async (req, res) => {
    try {
      const q = query(collection(db, "resources"), where("type", "==", req.params.type));
      const snapshot = await getDocs(q);
      const resources = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(resources);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch resources by type" });
    }
  });

  app.get("/api/resources/course/:courseId", async (req, res) => {
    try {
      const q = query(collection(db, "resources"), where("courseId", "==", req.params.courseId));
      const snapshot = await getDocs(q);
      const resources = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(resources);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch resources by course" });
    }
  });

  app.get("/api/quizzes/:lessonId", async (req, res) => {
    try {
      const q = query(collection(db, "quizzes"), where("lessonId", "==", req.params.lessonId));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const quiz = snapshot.docs[0];
        res.json({ id: quiz.id, ...quiz.data() });
      } else {
        res.status(404).json({ error: "Quiz not found" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch quiz" });
    }
  });

  app.post("/api/submit-quiz", async (req, res) => {
    const { quizId, answers, uid } = req.body;
    try {
      const quizRef = doc(db, "quizzes", quizId);
      const quizSnap = await getDoc(quizRef);
      if (!quizSnap.exists()) return res.status(404).json({ error: "Quiz not found" });

      const quizData = quizSnap.data();
      let score = 0;
      quizData.questions.forEach((q: any, index: number) => {
        if (answers[index] === q.correctAnswer) score++;
      });

      res.json({ score, total: quizData.questions.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to submit quiz" });
    }
  });

  app.get("/api/practice/:lessonId", async (req, res) => {
    try {
      const q = query(collection(db, "practice"), where("lessonId", "==", req.params.lessonId));
      const snapshot = await getDocs(q);
      const practice = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(practice);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch practice questions" });
    }
  });

  app.get("/api/coding/:lessonId", async (req, res) => {
    try {
      const q = query(collection(db, "coding"), where("lessonId", "==", req.params.lessonId));
      const snapshot = await getDocs(q);
      const coding = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(coding);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch coding problems" });
    }
  });

  // Seeding Logic
  async function seedDatabase(force = false) {
    try {
      console.log(`Seeding database (force=${force})...`);
      const courseIdMap: Record<string, string> = {};

      console.log("Starting seed process...");
      const courses = [
        { 
          id: "c1", 
          title: "Data Structures & Algorithms (DSA)", 
          description: "Master the fundamentals of DSA with this comprehensive guide inspired by GeeksforGeeks. Learn Arrays, Linked Lists, Trees, Graphs, and more.", 
          thumbnail: "https://3ca51ebc.delivery.rocketcdn.me/wp-content/uploads/2020/09/Data-structures-and-algorithms-new.webp", 
          introVideoUrl: "https://www.youtube.com/embed/8hly31xKli0",
          difficulty: "Intermediate", 
          category: "Computer Science", 
          enrolled: 25000, 
          rating: 4.9, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Algorithms & Time Complexity", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" },
            { title: "Linear & Binary Search", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" },
            { title: "Data Structures & Arrays", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" },
            { title: "Linked Lists", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" },
            { title: "Merge Sort", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" },
            { title: "Linked List Merge Sort", videoUrl: "https://www.youtube.com/embed/8hly31xKli0" }
          ]
        },
        { 
          id: "c2", 
          title: "Complete Web Development Bootcamp", 
          description: "Learn HTML, CSS, JavaScript, React, Node.js, and MongoDB. Build real-world projects and become a full-stack developer.", 
          thumbnail: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTdPlMePxtqpJg9-hCOkNUhZCKmCF2JtAQYVw&s", 
          introVideoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw",
          difficulty: "Beginner", 
          category: "Web Development", 
          enrolled: 18000, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "HTML Basics", videoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw" },
            { title: "CSS Basics & The Box Model", videoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw" },
            { title: "Flexbox & CSS Grid", videoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw" },
            { title: "Responsive Design", videoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw" },
            { title: "Positioning & Animations", videoUrl: "https://www.youtube.com/embed/HGTJBPNC-Gw" }
          ]
        },
        { 
          id: "c3", 
          title: "Python Programming Foundation", 
          description: "Start your coding journey with Python. Perfect for beginners who want to learn automation, data science, or web development.", 
          thumbnail: "https://webandcrafts.com/_next/image?url=https%3A%2F%2Fadmin.wac.co%2Fuploads%2FFeatures_Of_Python_1_f4ccd6d9f7.jpg&w=4500&q=90", 
          introVideoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc",
          difficulty: "Beginner", 
          category: "Programming", 
          enrolled: 15000, 
          rating: 4.7, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Setup & First Program", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc?start=0" },
            { title: "Variables & Data Types", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc?start=1800" },
            { title: "Lists & Tuples", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc?start=3600" },
            { title: "Functions & Return Statement", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc" },
            { title: "If Statements & Loops", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc" },
            { title: "Classes & Objects", videoUrl: "https://www.youtube.com/embed/eWRfhZUzrAc" }
          ]
        },
        { 
          id: "c4", 
          title: "Java Programming Masterclass", 
          description: "Deep dive into Java programming. Learn OOPS, Collections, Multithreading, and build robust applications.", 
          thumbnail: "https://cdn.hashnode.com/res/hashnode/image/upload/v1675180430218/c3cc52ca-23e7-4373-8b8e-97355d07ece4.jpeg", 
          introVideoUrl: "https://www.youtube.com/embed/BGTx91t8q50",
          difficulty: "Intermediate", 
          category: "Programming", 
          enrolled: 12000, 
          rating: 4.6, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Java Introduction & JDK Setup", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Variables & Data Types", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Operators & Math", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Strings & StringBuilder", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Control Flow (If, Switch)", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Loops (For, While)", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Methods & Scope", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Arrays & ArrayList", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "OOP: Classes & Objects", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "OOP: Inheritance & Polymorphism", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "OOP: Abstraction & Interfaces", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Exception Handling", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" },
            { title: "Java Collections Framework", videoUrl: "https://www.youtube.com/embed/BGTx91t8q50" }
          ]
        },
        { 
          id: "c5", 
          title: "C++ Programming Foundation", 
          description: "Master C++ from scratch. Learn about pointers, memory management, STL, and competitive programming basics.", 
          thumbnail: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS83EQ2Mjvdgj0POZKKsQQvuij9OxTBeCGtfQ&s", 
          introVideoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y",
          difficulty: "Beginner", 
          category: "Programming", 
          enrolled: 10000, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "C++ Introduction & Compiler Setup", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Variables & Data Types", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Operators & Expressions", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Control Flow (If, Switch)", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Loops (For, While)", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Functions & Overloading", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Arrays & Vectors", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Pointers & References", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "OOP: Classes & Objects", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "OOP: Inheritance & Polymorphism", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "Standard Template Library (STL)", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" },
            { title: "File I/O & Exceptions", videoUrl: "https://www.youtube.com/embed/vLnPwxZdW4Y" }
          ]
        },
        { 
          id: "c6", 
          title: "Artificial Intelligence Basics", 
          description: "Explore the world of AI. Learn about Machine Learning, Neural Networks, and the future of technology.", 
          thumbnail: "https://cdn.shopaccino.com/igmguru/products/ai-fundamentals-course-online-4506403674863236_m.jpg?v=547", 
          introVideoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0",
          difficulty: "Beginner", 
          category: "Technology", 
          enrolled: 8000, 
          rating: 4.9, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to AI", videoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0" },
            { title: "Machine Learning Basics", videoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0" },
            { title: "Neural Networks", videoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0" },
            { title: "Ethics in AI", videoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0" },
            { title: "AI Applications", videoUrl: "https://www.youtube.com/embed/rqqzwIysWJ0" }
          ]
        },
        { 
          id: "c7", 
          title: "Cyber Security Fundamentals", 
          description: "Protect yourself and your organization from cyber threats. Learn about network security, cryptography, and ethical hacking.", 
          thumbnail: "https://bis-dev.com/wp-content/uploads/2024/11/Cyber-Security.jpeg", 
          introVideoUrl: "https://www.youtube.com/embed/hM73lbxL1lI",
          difficulty: "Beginner", 
          category: "Technology", 
          enrolled: 9500, 
          rating: 4.7, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to Cyber Security", videoUrl: "https://www.youtube.com/embed/hM73lbxL1lI" },
            { title: "Network Security", videoUrl: "https://www.youtube.com/embed/hM73lbxL1lI" },
            { title: "Cryptography", videoUrl: "https://www.youtube.com/embed/hM73lbxL1lI" },
            { title: "Web Security", videoUrl: "https://www.youtube.com/embed/hM73lbxL1lI" },
            { title: "Ethical Hacking Basics", videoUrl: "https://www.youtube.com/embed/hM73lbxL1lI" }
          ]
        },
        { 
          id: "c8", 
          title: "Mathematics Fundamentals", 
          description: "Strengthen your mathematical foundation. Learn Algebra, Calculus, and Statistics essential for computer science.", 
          thumbnail: "https://static.vecteezy.com/system/resources/previews/025/361/817/non_2x/mathematics-outline-horizontal-banner-math-science-linear-illustration-vector.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y",
          difficulty: "Beginner", 
          category: "Academics", 
          enrolled: 7000, 
          rating: 4.5, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Algebra Fundamentals", videoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y" },
            { title: "Geometry & Trigonometry", videoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y" },
            { title: "Calculus Basics", videoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y" },
            { title: "Probability & Statistics", videoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y" },
            { title: "Linear Algebra Introduction", videoUrl: "https://www.youtube.com/embed/OmJ-4B-mS-Y" }
          ]
        },
        { 
          id: "c9", 
          title: "Data Science Basics", 
          description: "Learn how to extract insights from data. Master data visualization, statistical analysis, and big data tools.", 
          thumbnail: "https://thedatascientist.com/wp-content/uploads/2025/08/Data-Science.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/ua-CiDNNj30",
          difficulty: "Intermediate", 
          category: "Technology", 
          enrolled: 11000, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Introduction to Data Science", videoUrl: "https://www.youtube.com/embed/ua-CiDNNj30" },
            { title: "Data Visualization", videoUrl: "https://www.youtube.com/embed/ua-CiDNNj30" },
            { title: "Statistical Analysis", videoUrl: "https://www.youtube.com/embed/ua-CiDNNj30" },
            { title: "Big Data Tools", videoUrl: "https://www.youtube.com/embed/ua-CiDNNj30" },
            { title: "Data Cleaning & Preprocessing", videoUrl: "https://www.youtube.com/embed/ua-CiDNNj30" }
          ]
        },
        { 
          id: "c10", 
          title: "Communication Skills", 
          description: "Enhance your professional communication. Learn verbal, non-verbal, and written communication techniques.", 
          thumbnail: "https://s3-ap-south-1.amazonaws.com/ricedigitals3bucket/AUPortalContent/2021/05/18070546/Untitled-design-25.png", 
          introVideoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk",
          difficulty: "Beginner", 
          category: "Skills", 
          enrolled: 6000, 
          rating: 4.6, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to Communication", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" },
            { title: "The Communication Process", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" },
            { title: "Barriers to Effective Communication", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" },
            { title: "Non-Verbal Cues", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" },
            { title: "Listening Skills", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" },
            { title: "Emotional Intelligence", videoUrl: "https://www.youtube.com/embed/A0BMyN3Eofk" }
          ]
        },
        { 
          id: "c11", 
          title: "C Programming", 
          description: "Learn the fundamentals of C programming. Master variables, loops, functions, and memory management.", 
          thumbnail: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRaVEbySPpL6thTKRzdESt5v75g5Ie4J_G69w&s", 
          introVideoUrl: "https://www.youtube.com/embed/xND0t1pr3KY",
          difficulty: "Beginner", 
          category: "Programming", 
          enrolled: 5000, 
          rating: 4.7, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Introduction & Setup", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Variables & Data Types", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Input & Output", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Operators & Expressions", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Control Flow (If, Switch)", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Loops (For, While, Do-While)", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Functions & Recursion", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Arrays & Strings", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Pointers & Memory Management", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "Structures & Unions", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" },
            { title: "File Handling", videoUrl: "https://www.youtube.com/embed/xND0t1pr3KY" }
          ]
        },
        { 
          id: "c12", 
          title: "JavaScript", 
          description: "Master JavaScript, the language of the web. Learn ES6+, async programming, and DOM manipulation.", 
          thumbnail: "https://i0.wp.com/blog.nashtechglobal.com/wp-content/uploads/2023/09/R.jpeg?fit=1280%2C720&ssl=1", 
          introVideoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg",
          difficulty: "Intermediate", 
          category: "Programming", 
          enrolled: 14000, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "JS Introduction & Setup", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Variables (let, const, var)", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Data Types & Type Conversion", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Operators & Math", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Control Flow & Logic", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Loops & Iteration", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Functions & Arrow Functions", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Objects & Arrays", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "DOM Manipulation Basics", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Event Listeners", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "Async/Await & Promises", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" },
            { title: "ES6+ Features", videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg" }
          ]
        },
        { 
          id: "c13", 
          title: "JS Basics", 
          description: "A beginner-friendly introduction to JavaScript for web development.", 
          thumbnail: "https://res.cloudinary.com/dz209s6jk/image/upload/v1712224940/LearningPaths/vcu7qvitarxosrblkpld.png", 
          introVideoUrl: "https://www.youtube.com/embed/vEROU2XtPR8",
          difficulty: "Beginner", 
          category: "Web Development", 
          enrolled: 8500, 
          rating: 4.6, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "What is JavaScript?", videoUrl: "https://www.youtube.com/embed/vEROU2XtPR8" },
            { title: "Variables & Constants", videoUrl: "https://www.youtube.com/embed/vEROU2XtPR8" },
            { title: "Primitive Types & Dynamic Typing", videoUrl: "https://www.youtube.com/embed/vEROU2XtPR8" },
            { title: "Objects & Arrays", videoUrl: "https://www.youtube.com/embed/vEROU2XtPR8" },
            { title: "Functions & Types of Functions", videoUrl: "https://www.youtube.com/embed/vEROU2XtPR8" }
          ]
        },
        { 
          id: "c14", 
          title: "React Frontend", 
          description: "Build modern, interactive user interfaces with React. Learn components, hooks, and state management.", 
          thumbnail: "https://cdn-strapi.sayonetech.com/media/Is_React_Js_JS_Frontend_Or_Backend_7b44f24e13.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/Wt3isV2irrA",
          difficulty: "Intermediate", 
          category: "Web Development", 
          enrolled: 22000, 
          rating: 4.9, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Introduction to React", videoUrl: "https://www.youtube.com/embed/Wt3isV2irrA" },
            { title: "Components & Project Structure", videoUrl: "https://www.youtube.com/embed/Wt3isV2irrA" },
            { title: "Rendering Lists & Conditional Rendering", videoUrl: "https://www.youtube.com/embed/Wt3isV2irrA" },
            { title: "Handling Events & State", videoUrl: "https://www.youtube.com/embed/Wt3isV2irrA" },
            { title: "Passing Event Arguments", videoUrl: "https://www.youtube.com/embed/Wt3isV2irrA" }
          ]
        },
        { 
          id: "c15", 
          title: "Node JS Backend", 
          description: "Build scalable backend services and APIs using Node.js and Express.", 
          thumbnail: "https://www.orientsoftware.com/Themes/Content/Images/blog/2025-05-26/nodejs-backend-what-is.webp", 
          introVideoUrl: "https://www.youtube.com/embed/g09PoiCob4Y",
          difficulty: "Intermediate", 
          category: "Web Development", 
          enrolled: 16000, 
          rating: 4.7, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Node Architecture & How it Works", videoUrl: "https://www.youtube.com/embed/g09PoiCob4Y" },
            { title: "Node Module System", videoUrl: "https://www.youtube.com/embed/g09PoiCob4Y" },
            { title: "Built-in Modules (Path, OS, FS)", videoUrl: "https://www.youtube.com/embed/g09PoiCob4Y" },
            { title: "Events & EventEmitter", videoUrl: "https://www.youtube.com/embed/g09PoiCob4Y" },
            { title: "HTTP Module & Building a Web Server", videoUrl: "https://www.youtube.com/embed/g09PoiCob4Y" }
          ]
        },
        { 
          id: "c16", 
          title: "Biology Fundamentals", 
          description: "Explore the science of life. Learn about cells, genetics, evolution, and ecosystems.", 
          thumbnail: "https://png.pngtree.com/png-vector/20221227/ourmid/pngtree-set-of-biology-doodle-lines-for-schools-and-universities-an-overview-of-the-subject-vector-png-image_43468528.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk",
          difficulty: "Beginner", 
          category: "Academics", 
          enrolled: 4000, 
          rating: 4.5, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to Biology", videoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk" },
            { title: "Cell Structure & Function", videoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk" },
            { title: "Genetics & Inheritance", videoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk" },
            { title: "Evolution & Diversity", videoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk" },
            { title: "Ecology & Environment", videoUrl: "https://www.youtube.com/embed/Ry41Z0UOLxk" }
          ]
        },
        { 
          id: "c17", 
          title: "Physics Fundamentals", 
          description: "Understand the fundamental laws of nature. Learn mechanics, thermodynamics, and electromagnetism.", 
          thumbnail: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQkwcsU5lhB4GHLuev_vsABHKWst5kvknjMxA&s", 
          introVideoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc",
          difficulty: "Beginner", 
          category: "Academics", 
          enrolled: 4500, 
          rating: 4.6, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to Physics", videoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc" },
            { title: "Classical Mechanics", videoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc" },
            { title: "Thermodynamics", videoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc" },
            { title: "Electromagnetism", videoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc" },
            { title: "Modern Physics", videoUrl: "https://www.youtube.com/embed/WVNjE4BPHKc" }
          ]
        },
        { 
          id: "c18", 
          title: "Chemistry Fundamentals", 
          description: "Discover the composition, structure, and properties of matter. Learn about atoms, molecules, and reactions.", 
          thumbnail: "https://www.meritstore.in/wp-content/uploads/2016/12/10-reasons-to-love-Chemistry.png", 
          introVideoUrl: "https://www.youtube.com/embed/5iTOphGnCtg",
          difficulty: "Beginner", 
          category: "Academics", 
          enrolled: 4200, 
          rating: 4.5, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Introduction to Chemistry", videoUrl: "https://www.youtube.com/embed/5iTOphGnCtg" },
            { title: "Atomic Structure", videoUrl: "https://www.youtube.com/embed/5iTOphGnCtg" },
            { title: "Chemical Bonding", videoUrl: "https://www.youtube.com/embed/5iTOphGnCtg" },
            { title: "Reactions & Stoichiometry", videoUrl: "https://www.youtube.com/embed/5iTOphGnCtg" },
            { title: "Organic Chemistry Basics", videoUrl: "https://www.youtube.com/embed/5iTOphGnCtg" }
          ]
        },
        { 
          id: "c19", 
          title: "AIML", 
          description: "Dive into Artificial Intelligence and Machine Learning. Learn algorithms, models, and real-world applications.", 
          thumbnail: "https://avatars.githubusercontent.com/u/140019143?s=280&v=4", 
          introVideoUrl: "https://www.youtube.com/embed/N8svLoC2eNA",
          difficulty: "Intermediate", 
          category: "Technology", 
          enrolled: 12500, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Introduction to AIML", videoUrl: "https://www.youtube.com/embed/N8svLoC2eNA" },
            { title: "Supervised Learning", videoUrl: "https://www.youtube.com/embed/N8svLoC2eNA" },
            { title: "Unsupervised Learning", videoUrl: "https://www.youtube.com/embed/N8svLoC2eNA" },
            { title: "Deep Learning Basics", videoUrl: "https://www.youtube.com/embed/N8svLoC2eNA" },
            { title: "Neural Networks & Computer Vision", videoUrl: "https://www.youtube.com/embed/N8svLoC2eNA" }
          ]
        },
        { 
          id: "c20", 
          title: "IoT (Internet of Things)", 
          description: "Connect the physical world to the internet. Learn about sensors, microcontrollers, and IoT protocols.", 
          thumbnail: "https://kineis.com/wp-content/uploads/2025/03/IoT-internet-of-things.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0",
          difficulty: "Intermediate", 
          category: "Technology", 
          enrolled: 8200, 
          rating: 4.7, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "IoT Architecture", videoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0" },
            { title: "Sensors & Actuators", videoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0" },
            { title: "IoT Communication Protocols", videoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0" },
            { title: "Cloud Integration", videoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0" },
            { title: "IoT Security", videoUrl: "https://www.youtube.com/embed/b7GC4Zr74M0" }
          ]
        },
        { 
          id: "c21", 
          title: "Robotics Basics", 
          description: "Get started with robotics. Learn about kinematics, control systems, and programming robots.", 
          thumbnail: "https://www.stemrobo.com/wp-content/uploads/2024/01/blog-24.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s",
          difficulty: "Beginner", 
          category: "Technology", 
          enrolled: 6500, 
          rating: 4.6, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Introduction to Robotics", videoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s" },
            { title: "Sensors and Perception", videoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s" },
            { title: "Actuation and Movement", videoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s" },
            { title: "Robot Programming", videoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s" },
            { title: "Robotics Applications", videoUrl: "https://www.youtube.com/embed/uNfUAJBuZ0s" }
          ]
        },
        { 
          id: "c22", 
          title: "Natural Language Processing (NLP)", 
          description: "Teach computers to understand human language. Learn text processing, sentiment analysis, and language models.", 
          thumbnail: "https://www.blumeglobal.com/media/wp-content/uploads/2018/11/NLP-image-scaled.jpg?v=1da48718886f060", 
          introVideoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA",
          difficulty: "Advanced", 
          category: "Technology", 
          enrolled: 9000, 
          rating: 4.9, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Text Preprocessing", videoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA" },
            { title: "Word Embeddings", videoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA" },
            { title: "Sequence Models", videoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA" },
            { title: "Transformers & LLMs", videoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA" },
            { title: "Sentiment Analysis", videoUrl: "https://www.youtube.com/embed/SNG7yLLh_lA" }
          ]
        },
        { 
          id: "c23", 
          title: "Time Management & Productivity", 
          description: "Master your time and boost your productivity. Learn effective techniques for planning, prioritizing, and executing tasks.", 
          thumbnail: "https://blog.udemy.com/wp-content/uploads/2014/03/bigstock-Word-Cloud-Time-Management-49941908.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/A9WFby4wbqg",
          difficulty: "Beginner", 
          category: "Skills", 
          enrolled: 15000, 
          rating: 4.8, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "Understanding Time Management", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" },
            { title: "Setting SMART Goals", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" },
            { title: "The Eisenhower Matrix", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" },
            { title: "Eliminating Distractions", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" },
            { title: "The Pomodoro Technique", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" },
            { title: "Review and Reflect", videoUrl: "https://www.youtube.com/embed/A9WFby4wbqg" }
          ]
        },
        { 
          id: "c24", 
          title: "Teamwork & Collaboration", 
          description: "Enhance your ability to work effectively in teams. Learn communication, conflict resolution, and collaborative problem-solving.", 
          thumbnail: "https://zenkit.com/wp-content/uploads/2018/02/header.en67.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY",
          difficulty: "Beginner", 
          category: "Skills", 
          enrolled: 11000, 
          rating: 4.7, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "The Importance of Teamwork", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" },
            { title: "Building Trust in Teams", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" },
            { title: "Effective Team Dynamics", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" },
            { title: "Collaborative Problem Solving", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" },
            { title: "Conflict Resolution", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" },
            { title: "Celebrating Success", videoUrl: "https://www.youtube.com/embed/NsndhCQ5hRY" }
          ]
        },
        { 
          id: "c25", 
          title: "Object-Oriented Programming (OOP)", 
          description: "Master the concepts of Object-Oriented Programming. Learn about classes, objects, inheritance, polymorphism, and encapsulation.", 
          thumbnail: "https://miro.medium.com/1*xLGPi1FiC9_TnedLZiswUw.png", 
          introVideoUrl: "https://www.youtube.com/embed/SiBw7os-_zI",
          difficulty: "Intermediate", 
          category: "Computer Science", 
          enrolled: 18500, 
          rating: 4.8, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "OOP Concepts", videoUrl: "https://www.youtube.com/embed/SiBw7os-_zI" },
            { title: "Classes & Objects", videoUrl: "https://www.youtube.com/embed/SiBw7os-_zI" },
            { title: "Inheritance & Polymorphism", videoUrl: "https://www.youtube.com/embed/SiBw7os-_zI" },
            { title: "Design Patterns", videoUrl: "https://www.youtube.com/embed/SiBw7os-_zI" }
          ]
        },
        { 
          id: "c26", 
          title: "Database Management Systems (DBMS)", 
          description: "Learn how to design, implement, and manage databases. Master SQL, normalization, and understand NoSQL databases.", 
          thumbnail: "https://img.freepik.com/premium-vector/dbms-database-management-system-concept-with-icon-set-with-big-word-text-center-vector_25156-559.jpg", 
          introVideoUrl: "https://www.youtube.com/embed/c5HAwKX-suM",
          difficulty: "Intermediate", 
          category: "Computer Science", 
          enrolled: 21000, 
          rating: 4.7, 
          isProgramming: true, 
          progress: 0,
          modules: [
            { title: "Relational Databases", videoUrl: "https://www.youtube.com/embed/c5HAwKX-suM" },
            { title: "SQL Basics", videoUrl: "https://www.youtube.com/embed/c5HAwKX-suM" },
            { title: "Normalization", videoUrl: "https://www.youtube.com/embed/c5HAwKX-suM" },
            { title: "NoSQL Databases", videoUrl: "https://www.youtube.com/embed/c5HAwKX-suM" }
          ]
        },
        { 
          id: "c27", 
          title: "Operating Systems Basics", 
          description: "Understand the core concepts of operating systems. Learn about process management, memory management, and file systems.", 
          thumbnail: "https://media.licdn.com/dms/image/v2/C4E12AQGWD6t-0FMUBw/article-cover_image-shrink_720_1280/article-cover_image-shrink_720_1280/0/1590942204521?e=2147483647&v=beta&t=ZMlC9WtDZFinER_Rjr-kOyZvoDT--FxJapUHkwCVWoI", 
          introVideoUrl: "https://www.youtube.com/embed/yK1uBHPdp30",
          difficulty: "Intermediate", 
          category: "Computer Science", 
          enrolled: 16000, 
          rating: 4.6, 
          isProgramming: false, 
          progress: 0,
          modules: [
            { title: "OS Architecture", videoUrl: "https://www.youtube.com/embed/yK1uBHPdp30" },
            { title: "Process Management", videoUrl: "https://www.youtube.com/embed/yK1uBHPdp30" },
            { title: "Memory Management", videoUrl: "https://www.youtube.com/embed/yK1uBHPdp30" },
            { title: "File Systems", videoUrl: "https://www.youtube.com/embed/yK1uBHPdp30" }
          ]
        }
      ];

      const seedPromises = courses.map(async (course) => {
        const { modules, ...courseData } = course;
        console.log(`Seeding course: ${course.title}`);
        await setDoc(doc(db, "courses", course.id), courseData);
        
        const modulePromises = modules.map(async (moduleData: any, i) => {
          const lessonId = `l${course.id}_${i + 1}`;
          const title = typeof moduleData === 'string' ? moduleData : moduleData.title;
          const videoUrl = typeof moduleData === 'string' ? "https://www.youtube.com/embed/dQw4w9WgXcQ" : (moduleData.videoUrl || "https://www.youtube.com/embed/dQw4w9WgXcQ");
          
          console.log(`  Seeding lesson: ${title}`);
          
          const lessonPromise = setDoc(doc(db, "lessons", lessonId), {
            courseId: course.id,
            title: title,
            videoUrl: videoUrl,
            order: i + 1
          });
          
          const quizPromise = setDoc(doc(db, "quizzes", `q${lessonId}`), {
            lessonId,
            questions: [
              { 
                id: "1", 
                text: `What is the primary purpose of ${title} in the context of ${course.title}?`, 
                options: [
                  `To provide a foundational understanding of ${title}`,
                  `To implement advanced features of ${title}`,
                  `To optimize performance of ${title}`,
                  `To debug issues related to ${title}`
                ], 
                correctAnswer: 0,
                explanation: `The primary purpose of ${title} is to establish a core understanding of the topic, which is essential before moving on to more complex implementations.`
              },
              { 
                id: "2", 
                text: `Which of the following is a key characteristic of ${title}?`, 
                options: [
                  "Scalability and efficiency",
                  "Simplicity and ease of use",
                  "Robustness and security",
                  "All of the above"
                ], 
                correctAnswer: 3,
                explanation: `As discussed in the lesson, ${title} is designed to be scalable, efficient, simple to use, and robust, making it a versatile tool.`
              },
              { 
                id: "3", 
                text: `How does ${title} integrate with other components in ${course.title}?`, 
                options: [
                  "It operates independently",
                  "It serves as a middleware layer",
                  "It provides a shared interface",
                  "It acts as a data source"
                ], 
                correctAnswer: 2,
                explanation: `${title} typically provides a shared interface that allows different parts of the system to communicate and work together seamlessly.`
              },
              { 
                id: "4", 
                text: `What is a common challenge when working with ${title}?`, 
                options: [
                  "Initial configuration complexity",
                  "Resource management",
                  "Error handling and debugging",
                  "Maintaining backward compatibility"
                ], 
                correctAnswer: 2,
                explanation: `One of the most common challenges with ${title} is effectively handling errors and debugging issues that arise during implementation.`
              },
              { 
                id: "5", 
                text: `Which statement best describes the best practice for using ${title}?`, 
                options: [
                  "Use it only for small-scale projects",
                  "Always follow the latest documentation",
                  "Avoid using it in production environments",
                  "Use it only when absolutely necessary"
                ], 
                correctAnswer: 1,
                explanation: `Following the most up-to-date documentation is a critical best practice to ensure you are using ${title} correctly and safely.`
              }
            ]
          });

          const practicePromise = setDoc(doc(db, "practice", `p${lessonId}`), {
            lessonId,
            question: `Write a short summary of what you learned about ${title}.`,
            answer: "..."
          });

          let codingPromise = Promise.resolve();
          if (course.isProgramming) {
            codingPromise = setDoc(doc(db, "coding", `code${lessonId}`), {
              lessonId,
              title: `${title} Challenge`,
              description: `Implement a basic example related to ${title}.`,
              initialCode: "// Start coding here",
              solution: "// Solution here",
              language: (course.id === "c1" || course.id === "c5" || course.id === "c11") ? "cpp" : (course.id === "c3" ? "python" : (course.id === "c4" ? "java" : "javascript"))
            });
          }

          return Promise.all([lessonPromise, quizPromise, practicePromise, codingPromise]);
        });

        return Promise.all(modulePromises);
      });

      await Promise.all(seedPromises);

      // Seed Advanced Resources
      const resourcesSnapshot = await getDocs(collection(db, "resources"));
      if (resourcesSnapshot.empty || force) {
        console.log("Seeding Advanced Resources...");
        const advancedResources = [
          // PDF Notes
          {
            id: "res_pdf_1",
            title: "HTML5 & CSS3 Quick Notes",
            description: "Short notes covering essential HTML5 tags and CSS3 properties for quick revision.",
            type: "pdf",
            category: "Web Development",
            courseId: "c2",
            lessonId: "lc2_1",
            url: "https://www3.cs.stonybrook.edu/~pfodor/courses/CSE316/L03-HTML_CSS.pdf"
          },
          {
            id: "res_pdf_2",
            title: "AI Basics: A Comprehensive Guide",
            description: "Detailed notes on Artificial Intelligence fundamentals, history, and core concepts.",
            type: "pdf",
            category: "AI",
            courseId: "c19",
            lessonId: "lc19_1",
            url: "https://msftstories.thesourcemediaassets.com/sites/93/2020/04/Student-Guide-Module-1-Fundamentals-of-AI.pdf"
          },
          {
            id: "res_pdf_3",
            title: "Python for Beginners Summary",
            description: "A summary of Python syntax, data types, and basic control structures.",
            type: "pdf",
            category: "Programming",
            courseId: "c3",
            lessonId: "lc3_1",
            url: "https://benthambooks.com/ebook-files/sample-files/9789815179637-sample.pdf"
          },
          {
            id: "res_pdf_4",
            title: "Data Structures & Algorithms Handbook",
            description: "A comprehensive guide to common data structures and algorithmic paradigms.",
            type: "pdf",
            category: "Computer Science",
            courseId: "c1",
            lessonId: "lc1_1",
            url: "https://www.vidyalankar.org/infinite/assets/docs/study-material/cse-module-3.pdf"
          },
          
          // Cheat Sheets
          {
            id: "res_cheat_1",
            title: "JavaScript Functions Cheat Sheet",
            description: "One-page reference for common JavaScript functions, array methods, and string operations.",
            type: "cheatsheet",
            category: "Programming",
            courseId: "c12",
            lessonId: "lc12_1",
            url: "https://htmlcheatsheet.com/js/"
          },
          {
            id: "res_cheat_2",
            title: "CSS Properties Reference",
            description: "Quick reference guide for CSS selectors, box model, flexbox, and grid properties.",
            type: "cheatsheet",
            category: "Web Development",
            courseId: "c2",
            lessonId: "lc2_2",
            url: "https://htmlcheatsheet.com/css/"
          },
          {
            id: "res_cheat_3",
            title: "Python Data Science Cheat Sheet",
            description: "Essential libraries and functions for data science in Python (NumPy, Pandas, Matplotlib).",
            type: "cheatsheet",
            category: "Data Science",
            courseId: "c9",
            lessonId: "lc9_1",
            url: "https://pandas.pydata.org/Pandas_Cheat_Sheet.pdf"
          },
          {
            id: "res_cheat_4",
            title: "React Hooks Quick Reference",
            description: "A handy guide for useState, useEffect, useContext, and other common React hooks.",
            type: "cheatsheet",
            category: "Web Development",
            courseId: "c14",
            lessonId: "lc14_1",
            url: "https://reactcheatsheet.com/"
          },

          // Coding Examples
          {
            id: "res_code_1",
            title: "Simple Calculator in JavaScript",
            description: "A working example of a basic calculator implemented using HTML, CSS, and vanilla JavaScript.",
            type: "code",
            category: "Programming",
            courseId: "c13",
            lessonId: "lc13_1",
            url: "https://github.com/topics/calculator-javascript"
          },
          {
            id: "res_code_2",
            title: "Python Machine Learning Example",
            description: "A mini project showing how to implement a simple linear regression model using Scikit-Learn.",
            type: "code",
            category: "AI",
            courseId: "c19",
            lessonId: "lc19_2",
            url: "https://github.com/scikit-learn/scikit-learn"
          },
          {
            id: "res_code_3",
            title: "React Todo App Snippet",
            description: "Code snippet for a functional Todo application built with React hooks and state management.",
            type: "code",
            category: "Web Development",
            courseId: "c14",
            lessonId: "lc14_2",
            url: "https://github.com/topics/react-todo-app"
          },
          {
            id: "res_code_4",
            title: "Node.js Express Server Template",
            description: "A boilerplate for setting up a basic Express server with routing and middleware.",
            type: "code",
            category: "Web Development",
            courseId: "c15",
            lessonId: "lc15_1",
            url: "https://github.com/expressjs/express"
          },

          // Infographics
          {
            id: "res_info_1",
            title: "Operating System Process Flow",
            description: "Visual diagram explaining the lifecycle of a process in an operating system.",
            type: "infographic",
            category: "Computer Science",
            courseId: "c27",
            lessonId: "lc27_1",
            url: "https://www.tutorialspoint.com/operating_system/images/conceptual_view.jpg",
            thumbnail: "https://www.tutorialspoint.com/operating_system/images/conceptual_view.jpg"
          },
          {
            id: "res_info_2",
            title: "Machine Learning Pipeline Diagram",
            description: "Infographic showing the stages of a typical machine learning workflow from data collection to deployment.",
            type: "infographic",
            category: "AI",
            courseId: "c19",
            lessonId: "lc19_3",
            url: "https://www.xenonstack.com/hs-fs/hubfs/xenonstack-machine-learning-pipeline.png?width=640&height=360&name=xenonstack-machine-learning-pipeline.png",
            thumbnail: "https://www.xenonstack.com/hs-fs/hubfs/xenonstack-machine-learning-pipeline.png?width=640&height=360&name=xenonstack-machine-learning-pipeline.png"
          },
          {
            id: "res_info_3",
            title: "HTTP Request-Response Cycle",
            description: "Visual explanation of how web browsers communicate with servers via HTTP.",
            type: "infographic",
            category: "Web Development",
            courseId: "c15",
            lessonId: "lc15_2",
            url: "https://media.geeksforgeeks.org/wp-content/uploads/20250705152348042640/Request-and-Response-Cycle.webp",
            thumbnail: "https://media.geeksforgeeks.org/wp-content/uploads/20250705152348042640/Request-and-Response-Cycle.webp"
          },

          // Mini Projects
          {
            id: "res_proj_1",
            title: "Weather Dashboard Mini Project",
            description: "A complete mini project using a weather API to display real-time weather data for different cities.",
            type: "project",
            category: "Web Development",
            courseId: "c12",
            lessonId: "lc12_2",
            url: "https://github.com/topics/weather-dashboard"
          },
          {
            id: "res_proj_2",
            title: "Personal Portfolio Website",
            description: "A template and guide for building a professional personal portfolio website using modern web technologies.",
            type: "project",
            category: "Web Development",
            courseId: "c2",
            lessonId: "lc2_3",
            url: "https://github.com/topics/portfolio-website"
          },
          {
            id: "res_proj_3",
            title: "E-commerce Product Page",
            description: "A mini project focused on building a responsive product page with a shopping cart functionality.",
            type: "project",
            category: "Web Development",
            courseId: "c14",
            lessonId: "lc14_3",
            url: "https://github.com/topics/ecommerce-website"
          }
        ];

        for (const res of advancedResources) {
          await setDoc(doc(db, "resources", res.id), res);
        }
      }

      console.log("Database seeded successfully with GFG content and Advanced Resources");
    } catch (error) {
      console.error("Error seeding database:", error);
      throw error;
    }
  }

  // Seeding Route
  app.post("/api/seed", async (req, res) => {
    try {
      console.log("Manual seed requested (forcing)...");
      await seedDatabase(true);
      res.json({ message: "Database seeded successfully" });
    } catch (error) {
      console.error("Manual seed failed:", error);
      res.status(500).json({ error: "Failed to seed database", details: error instanceof Error ? error.message : String(error) });
    }
  });

    if (process.env.NODE_ENV !== "production") {
      const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
    }

    // Global Error Handler
    app.use((err: any, req: any, res: any, next: any) => {
      console.error("Global Error Handler caught:", err);
      res.status(500).json({ error: "Internal Server Error", message: err.message });
    });

    httpServer.listen(PORT, "0.0.0.0", async () => {
    console.log(`Server running on http://localhost:${PORT}`);
    
    // Auto-seed if empty or missing courses
    try {
      const snapshot = await getDocs(collection(db, "courses"));
      console.log(`Current course count: ${snapshot.size}`);
      const courseIds = snapshot.docs.map(d => d.id);
      const expectedIds = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "c10", "c11", "c12", "c13", "c14", "c15", "c16", "c17", "c18", "c19", "c20", "c21", "c22", "c23", "c24", "c25", "c26", "c27"];
      const missingIds = expectedIds.filter(id => !courseIds.includes(id));
      
      if (missingIds.length > 0) {
        console.log(`Missing courses: ${missingIds.join(", ")}. Seeding...`);
        await seedDatabase();
      } else {
        console.log("All 18 courses present. Skipping seed.");
        // Update Python course image if it's still the old one
        const pythonRef = doc(db, "courses", "c3");
        const pythonSnap = await getDoc(pythonRef);
        const newPythonThumb = "https://webandcrafts.com/_next/image?url=https%3A%2F%2Fadmin.wac.co%2Fuploads%2FFeatures_Of_Python_1_f4ccd6d9f7.jpg&w=4500&q=90";
        if (pythonSnap.exists() && pythonSnap.data().thumbnail !== newPythonThumb) {
          console.log("Updating Python course thumbnail...");
          await setDoc(pythonRef, { thumbnail: newPythonThumb }, { merge: true });
        }

        // Update Java course image if it's still the old one
        const javaRef = doc(db, "courses", "c4");
        const javaSnap = await getDoc(javaRef);
        if (javaSnap.exists() && javaSnap.data().thumbnail === "https://picsum.photos/seed/java/800/450") {
          console.log("Updating Java course thumbnail...");
          await setDoc(javaRef, { thumbnail: "https://cdn.hashnode.com/res/hashnode/image/upload/v1675180430218/c3cc52ca-23e7-4373-8b8e-97355d07ece4.jpeg" }, { merge: true });
        }

        // Update DSA course (c1)
        const dsaRef = doc(db, "courses", "c1");
        const dsaSnap = await getDoc(dsaRef);
        const newDsaThumb = "https://3ca51ebc.delivery.rocketcdn.me/wp-content/uploads/2020/09/Data-structures-and-algorithms-new.webp";
        const newDsaVideo = "https://www.youtube.com/embed/8hly31xKli0";
        const dsaModules = [
          { title: "Algorithms & Time Complexity", videoUrl: newDsaVideo },
          { title: "Linear & Binary Search", videoUrl: newDsaVideo },
          { title: "Data Structures & Arrays", videoUrl: newDsaVideo },
          { title: "Linked Lists", videoUrl: newDsaVideo },
          { title: "Merge Sort", videoUrl: newDsaVideo },
          { title: "Linked List Merge Sort", videoUrl: newDsaVideo }
        ];
        const dsaLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c1"));
        const dsaLessonsSnap = await getDocs(dsaLessonsQuery);

        if (dsaSnap.exists() && (dsaSnap.data().thumbnail !== newDsaThumb || dsaSnap.data().introVideoUrl !== newDsaVideo || dsaLessonsSnap.size !== dsaModules.length)) {
          console.log("Updating DSA course thumbnail, video, and lessons...");
          await setDoc(dsaRef, { thumbnail: newDsaThumb, introVideoUrl: newDsaVideo }, { merge: true });
          for (const lessonDoc of dsaLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < dsaModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc1_${i + 1}`), {
              courseId: "c1",
              title: dsaModules[i].title,
              videoUrl: dsaModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Web Dev course (c2) - HTML/CSS
        const webRef = doc(db, "courses", "c2");
        const webSnap = await getDoc(webRef);
        const newWebThumb = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTdPlMePxtqpJg9-hCOkNUhZCKmCF2JtAQYVw&s";
        const newWebVideo = "https://www.youtube.com/embed/HGTJBPNC-Gw";
        const webModules = [
          { title: "HTML Basics", videoUrl: newWebVideo },
          { title: "CSS Basics & The Box Model", videoUrl: newWebVideo },
          { title: "Flexbox & CSS Grid", videoUrl: newWebVideo },
          { title: "Responsive Design", videoUrl: newWebVideo },
          { title: "Positioning & Animations", videoUrl: newWebVideo }
        ];
        const webLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c2"));
        const webLessonsSnap = await getDocs(webLessonsQuery);

        if (webSnap.exists() && (webSnap.data().thumbnail !== newWebThumb || webSnap.data().introVideoUrl !== newWebVideo || webLessonsSnap.size !== webModules.length)) {
          console.log("Updating Web Dev course thumbnail, video, and lessons...");
          await setDoc(webRef, { thumbnail: newWebThumb, introVideoUrl: newWebVideo }, { merge: true });
          for (const lessonDoc of webLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < webModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc2_${i + 1}`), {
              courseId: "c2",
              title: webModules[i].title,
              videoUrl: webModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update C++ course image
        const cppRef = doc(db, "courses", "c5");
        const cppSnap = await getDoc(cppRef);
        if (cppSnap.exists() && cppSnap.data().thumbnail === "https://picsum.photos/seed/cpp/800/450") {
          console.log("Updating C++ course thumbnail...");
          await setDoc(cppRef, { thumbnail: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS83EQ2Mjvdgj0POZKKsQQvuij9OxTBeCGtfQ&s" }, { merge: true });
        }

        // Update C Programming course image and video
        const cProgRef = doc(db, "courses", "c11");
        const cProgSnap = await getDoc(cProgRef);
        const newCProgThumb = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRaVEbySPpL6thTKRzdESt5v75g5Ie4J_G69w&s";
        const newCProgVideo = "https://www.youtube.com/embed/xND0t1pr3KY";
        const cProgModules = [
          { title: "Introduction & Setup", videoUrl: newCProgVideo },
          { title: "Variables & Data Types", videoUrl: newCProgVideo },
          { title: "Input & Output", videoUrl: newCProgVideo },
          { title: "Operators & Expressions", videoUrl: newCProgVideo },
          { title: "Control Flow (If, Switch)", videoUrl: newCProgVideo },
          { title: "Loops (For, While, Do-While)", videoUrl: newCProgVideo },
          { title: "Functions & Recursion", videoUrl: newCProgVideo },
          { title: "Arrays & Strings", videoUrl: newCProgVideo },
          { title: "Pointers & Memory Management", videoUrl: newCProgVideo },
          { title: "Structures & Unions", videoUrl: newCProgVideo },
          { title: "File Handling", videoUrl: newCProgVideo }
        ];

        const cProgLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c11"));
        const cProgLessonsSnap = await getDocs(cProgLessonsQuery);

        if (cProgSnap.exists() && (cProgSnap.data().thumbnail !== newCProgThumb || cProgSnap.data().introVideoUrl !== newCProgVideo || cProgLessonsSnap.size !== cProgModules.length)) {
          console.log("Updating C Programming course thumbnail, video, and lessons...");
          await setDoc(cProgRef, { thumbnail: newCProgThumb, introVideoUrl: newCProgVideo }, { merge: true });
          
          // Re-seed lessons for this course
          for (const lessonDoc of cProgLessonsSnap.docs) {
             await deleteDoc(lessonDoc.ref);
          }
          for (let i = 0; i < cProgModules.length; i++) {
            const lessonId = `lc11_${i + 1}`;
            await setDoc(doc(db, "lessons", lessonId), {
              courseId: "c11",
              title: cProgModules[i].title,
              videoUrl: cProgModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update OOP course (c25)
        const oopRef = doc(db, "courses", "c25");
        const oopSnap = await getDoc(oopRef);
        const newOopThumb = "https://miro.medium.com/1*xLGPi1FiC9_TnedLZiswUw.png";
        const newOopVideo = "https://www.youtube.com/embed/SiBw7os-_zI";
        const oopModules = [
          { title: "OOP Concepts", videoUrl: newOopVideo },
          { title: "Classes & Objects", videoUrl: newOopVideo },
          { title: "Inheritance & Polymorphism", videoUrl: newOopVideo },
          { title: "Design Patterns", videoUrl: newOopVideo }
        ];
        const oopLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c25"));
        const oopLessonsSnap = await getDocs(oopLessonsQuery);

        if (oopSnap.exists() && (oopSnap.data().thumbnail !== newOopThumb || oopSnap.data().introVideoUrl !== newOopVideo || oopLessonsSnap.size !== oopModules.length)) {
          console.log("Updating OOP course thumbnail, video, and lessons...");
          await setDoc(oopRef, { thumbnail: newOopThumb, introVideoUrl: newOopVideo }, { merge: true });
          for (const lessonDoc of oopLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < oopModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc25_${i + 1}`), {
              courseId: "c25",
              title: oopModules[i].title,
              videoUrl: oopModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update DBMS course (c26)
        const dbmsRef = doc(db, "courses", "c26");
        const dbmsSnap = await getDoc(dbmsRef);
        const newDbmsThumb = "https://img.freepik.com/premium-vector/dbms-database-management-system-concept-with-icon-set-with-big-word-text-center-vector_25156-559.jpg";
        const newDbmsVideo = "https://www.youtube.com/embed/c5HAwKX-suM";
        const dbmsModules = [
          { title: "Relational Databases", videoUrl: newDbmsVideo },
          { title: "SQL Basics", videoUrl: newDbmsVideo },
          { title: "Normalization", videoUrl: newDbmsVideo },
          { title: "NoSQL Databases", videoUrl: newDbmsVideo }
        ];
        const dbmsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c26"));
        const dbmsLessonsSnap = await getDocs(dbmsLessonsQuery);

        if (dbmsSnap.exists() && (dbmsSnap.data().thumbnail !== newDbmsThumb || dbmsSnap.data().introVideoUrl !== newDbmsVideo || dbmsLessonsSnap.size !== dbmsModules.length)) {
          console.log("Updating DBMS course thumbnail, video, and lessons...");
          await setDoc(dbmsRef, { thumbnail: newDbmsThumb, introVideoUrl: newDbmsVideo }, { merge: true });
          for (const lessonDoc of dbmsLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < dbmsModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc26_${i + 1}`), {
              courseId: "c26",
              title: dbmsModules[i].title,
              videoUrl: dbmsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update OS course (c27)
        const osRef = doc(db, "courses", "c27");
        const osSnap = await getDoc(osRef);
        const newOsThumb = "https://media.licdn.com/dms/image/v2/C4E12AQGWD6t-0FMUBw/article-cover_image-shrink_720_1280/article-cover_image-shrink_720_1280/0/1590942204521?e=2147483647&v=beta&t=ZMlC9WtDZFinER_Rjr-kOyZvoDT--FxJapUHkwCVWoI";
        const newOsVideo = "https://www.youtube.com/embed/yK1uBHPdp30";
        const osModules = [
          { title: "OS Architecture", videoUrl: newOsVideo },
          { title: "Process Management", videoUrl: newOsVideo },
          { title: "Memory Management", videoUrl: newOsVideo },
          { title: "File Systems", videoUrl: newOsVideo }
        ];
        const osLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c27"));
        const osLessonsSnap = await getDocs(osLessonsQuery);

        if (osSnap.exists() && (osSnap.data().thumbnail !== newOsThumb || osSnap.data().introVideoUrl !== newOsVideo || osLessonsSnap.size !== osModules.length)) {
          console.log("Updating OS course thumbnail, video, and lessons...");
          await setDoc(osRef, { thumbnail: newOsThumb, introVideoUrl: newOsVideo }, { merge: true });
          for (const lessonDoc of osLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < osModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc27_${i + 1}`), {
              courseId: "c27",
              title: osModules[i].title,
              videoUrl: osModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Communication course (c10)
        const commRef = doc(db, "courses", "c10");
        const commSnap = await getDoc(commRef);
        const newCommThumb = "https://s3-ap-south-1.amazonaws.com/ricedigitals3bucket/AUPortalContent/2021/05/18070546/Untitled-design-25.png";
        const newCommVideo = "https://www.youtube.com/embed/A0BMyN3Eofk";
        const commModules = [
          { title: "Introduction to Communication", videoUrl: newCommVideo },
          { title: "The Communication Process", videoUrl: newCommVideo },
          { title: "Barriers to Effective Communication", videoUrl: newCommVideo },
          { title: "Non-Verbal Cues", videoUrl: newCommVideo },
          { title: "Listening Skills", videoUrl: newCommVideo },
          { title: "Emotional Intelligence", videoUrl: newCommVideo }
        ];
        const commLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c10"));
        const commLessonsSnap = await getDocs(commLessonsQuery);

        if (commSnap.exists() && (commSnap.data().thumbnail !== newCommThumb || commSnap.data().introVideoUrl !== newCommVideo || commLessonsSnap.size !== commModules.length)) {
          console.log("Updating Communication course thumbnail, video, and lessons...");
          await setDoc(commRef, { thumbnail: newCommThumb, introVideoUrl: newCommVideo }, { merge: true });
          for (const lessonDoc of commLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < commModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc10_${i + 1}`), {
              courseId: "c10",
              title: commModules[i].title,
              videoUrl: commModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Time Management course (c23)
        const timeRef = doc(db, "courses", "c23");
        const timeSnap = await getDoc(timeRef);
        const newTimeThumb = "https://blog.udemy.com/wp-content/uploads/2014/03/bigstock-Word-Cloud-Time-Management-49941908.jpg";
        const newTimeVideo = "https://www.youtube.com/embed/A9WFby4wbqg";
        const timeModules = [
          { title: "Understanding Time Management", videoUrl: newTimeVideo },
          { title: "Setting SMART Goals", videoUrl: newTimeVideo },
          { title: "The Eisenhower Matrix", videoUrl: newTimeVideo },
          { title: "Eliminating Distractions", videoUrl: newTimeVideo },
          { title: "The Pomodoro Technique", videoUrl: newTimeVideo },
          { title: "Review and Reflect", videoUrl: newTimeVideo }
        ];
        const timeLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c23"));
        const timeLessonsSnap = await getDocs(timeLessonsQuery);

        if (timeSnap.exists() && (timeSnap.data().thumbnail !== newTimeThumb || timeSnap.data().introVideoUrl !== newTimeVideo || timeLessonsSnap.size !== timeModules.length)) {
          console.log("Updating Time Management course thumbnail, video, and lessons...");
          await setDoc(timeRef, { thumbnail: newTimeThumb, introVideoUrl: newTimeVideo }, { merge: true });
          for (const lessonDoc of timeLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < timeModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc23_${i + 1}`), {
              courseId: "c23",
              title: timeModules[i].title,
              videoUrl: timeModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Teamwork course (c24)
        const teamRef = doc(db, "courses", "c24");
        const teamSnap = await getDoc(teamRef);
        const newTeamThumb = "https://zenkit.com/wp-content/uploads/2018/02/header.en67.jpg";
        const newTeamVideo = "https://www.youtube.com/embed/NsndhCQ5hRY";
        const teamModules = [
          { title: "The Importance of Teamwork", videoUrl: newTeamVideo },
          { title: "Building Trust in Teams", videoUrl: newTeamVideo },
          { title: "Effective Team Dynamics", videoUrl: newTeamVideo },
          { title: "Collaborative Problem Solving", videoUrl: newTeamVideo },
          { title: "Conflict Resolution", videoUrl: newTeamVideo },
          { title: "Celebrating Success", videoUrl: newTeamVideo }
        ];
        const teamLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c24"));
        const teamLessonsSnap = await getDocs(teamLessonsQuery);

        if (teamSnap.exists() && (teamSnap.data().thumbnail !== newTeamThumb || teamSnap.data().introVideoUrl !== newTeamVideo || teamLessonsSnap.size !== teamModules.length)) {
          console.log("Updating Teamwork course thumbnail, video, and lessons...");
          await setDoc(teamRef, { thumbnail: newTeamThumb, introVideoUrl: newTeamVideo }, { merge: true });
          for (const lessonDoc of teamLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < teamModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc24_${i + 1}`), {
              courseId: "c24",
              title: teamModules[i].title,
              videoUrl: teamModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update JavaScript course image and video
        const jsRef = doc(db, "courses", "c12");
        const jsSnap = await getDoc(jsRef);
        const newJsThumb = "https://i0.wp.com/blog.nashtechglobal.com/wp-content/uploads/2023/09/R.jpeg?fit=1280%2C720&ssl=1";
        const newJsVideo = "https://www.youtube.com/embed/PkZNo7MFNFg";
        const jsModules = [
          { title: "JS Introduction & Setup", videoUrl: newJsVideo },
          { title: "Variables (let, const, var)", videoUrl: newJsVideo },
          { title: "Data Types & Type Conversion", videoUrl: newJsVideo },
          { title: "Operators & Math", videoUrl: newJsVideo },
          { title: "Control Flow & Logic", videoUrl: newJsVideo },
          { title: "Loops & Iteration", videoUrl: newJsVideo },
          { title: "Functions & Arrow Functions", videoUrl: newJsVideo },
          { title: "Objects & Arrays", videoUrl: newJsVideo },
          { title: "DOM Manipulation Basics", videoUrl: newJsVideo },
          { title: "Event Listeners", videoUrl: newJsVideo },
          { title: "Async/Await & Promises", videoUrl: newJsVideo },
          { title: "ES6+ Features", videoUrl: newJsVideo }
        ];

        const jsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c12"));
        const jsLessonsSnap = await getDocs(jsLessonsQuery);

        if (jsSnap.exists() && (jsSnap.data().thumbnail !== newJsThumb || jsSnap.data().introVideoUrl !== newJsVideo || jsLessonsSnap.size !== jsModules.length)) {
          console.log("Updating JavaScript course thumbnail, video, and lessons...");
          await setDoc(jsRef, { thumbnail: newJsThumb, introVideoUrl: newJsVideo }, { merge: true });
          
          // Re-seed lessons for this course
          for (const lessonDoc of jsLessonsSnap.docs) {
             await deleteDoc(lessonDoc.ref);
          }
          for (let i = 0; i < jsModules.length; i++) {
            const lessonId = `lc12_${i + 1}`;
            await setDoc(doc(db, "lessons", lessonId), {
              courseId: "c12",
              title: jsModules[i].title,
              videoUrl: jsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Java course image and video
        const javaRefSync = doc(db, "courses", "c4");
        const javaSnapSync = await getDoc(javaRefSync);
        const newJavaThumbSync = "https://cdn.hashnode.com/res/hashnode/image/upload/v1675180430218/c3cc52ca-23e7-4373-8b8e-97355d07ece4.jpeg";
        const newJavaVideoSync = "https://www.youtube.com/embed/BGTx91t8q50";
        const javaModules = [
          { title: "Java Introduction & JDK Setup", videoUrl: newJavaVideoSync },
          { title: "Variables & Data Types", videoUrl: newJavaVideoSync },
          { title: "Operators & Math", videoUrl: newJavaVideoSync },
          { title: "Strings & StringBuilder", videoUrl: newJavaVideoSync },
          { title: "Control Flow (If, Switch)", videoUrl: newJavaVideoSync },
          { title: "Loops (For, While)", videoUrl: newJavaVideoSync },
          { title: "Methods & Scope", videoUrl: newJavaVideoSync },
          { title: "Arrays & ArrayList", videoUrl: newJavaVideoSync },
          { title: "OOP: Classes & Objects", videoUrl: newJavaVideoSync },
          { title: "OOP: Inheritance & Polymorphism", videoUrl: newJavaVideoSync },
          { title: "OOP: Abstraction & Interfaces", videoUrl: newJavaVideoSync },
          { title: "Exception Handling", videoUrl: newJavaVideoSync },
          { title: "Java Collections Framework", videoUrl: newJavaVideoSync }
        ];

        const javaLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c4"));
        const javaLessonsSnap = await getDocs(javaLessonsQuery);

        if (javaSnapSync.exists() && (javaSnapSync.data().thumbnail !== newJavaThumbSync || javaSnapSync.data().introVideoUrl !== newJavaVideoSync || javaLessonsSnap.size !== javaModules.length)) {
          console.log("Updating Java course thumbnail, video, and lessons...");
          await setDoc(javaRefSync, { thumbnail: newJavaThumbSync, introVideoUrl: newJavaVideoSync }, { merge: true });
          
          // Re-seed lessons for this course
          for (const lessonDoc of javaLessonsSnap.docs) {
             await deleteDoc(lessonDoc.ref);
          }
          for (let i = 0; i < javaModules.length; i++) {
            const lessonId = `lc4_${i + 1}`;
            await setDoc(doc(db, "lessons", lessonId), {
              courseId: "c4",
              title: javaModules[i].title,
              videoUrl: javaModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update C++ course image and video
        const cppRefSync = doc(db, "courses", "c5");
        const cppSnapSync = await getDoc(cppRefSync);
        const newCppThumbSync = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS83EQ2Mjvdgj0POZKKsQQvuij9OxTBeCGtfQ&s";
        const newCppVideoSync = "https://www.youtube.com/embed/vLnPwxZdW4Y";
        const cppModules = [
          { title: "C++ Introduction & Compiler Setup", videoUrl: newCppVideoSync },
          { title: "Variables & Data Types", videoUrl: newCppVideoSync },
          { title: "Operators & Expressions", videoUrl: newCppVideoSync },
          { title: "Control Flow (If, Switch)", videoUrl: newCppVideoSync },
          { title: "Loops (For, While)", videoUrl: newCppVideoSync },
          { title: "Functions & Overloading", videoUrl: newCppVideoSync },
          { title: "Arrays & Vectors", videoUrl: newCppVideoSync },
          { title: "Pointers & References", videoUrl: newCppVideoSync },
          { title: "OOP: Classes & Objects", videoUrl: newCppVideoSync },
          { title: "OOP: Inheritance & Polymorphism", videoUrl: newCppVideoSync },
          { title: "Standard Template Library (STL)", videoUrl: newCppVideoSync },
          { title: "File I/O & Exceptions", videoUrl: newCppVideoSync }
        ];

        const cppLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c5"));
        const cppLessonsSnap = await getDocs(cppLessonsQuery);

        if (cppSnapSync.exists() && (cppSnapSync.data().thumbnail !== newCppThumbSync || cppSnapSync.data().introVideoUrl !== newCppVideoSync || cppLessonsSnap.size !== cppModules.length)) {
          console.log("Updating C++ course thumbnail, video, and lessons...");
          await setDoc(cppRefSync, { thumbnail: newCppThumbSync, introVideoUrl: newCppVideoSync }, { merge: true });
          
          // Re-seed lessons for this course
          for (const lessonDoc of cppLessonsSnap.docs) {
             await deleteDoc(lessonDoc.ref);
          }
          for (let i = 0; i < cppModules.length; i++) {
            const lessonId = `lc5_${i + 1}`;
            await setDoc(doc(db, "lessons", lessonId), {
              courseId: "c5",
              title: cppModules[i].title,
              videoUrl: cppModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update JS Basics course (c13)
        const jsBasicsRef = doc(db, "courses", "c13");
        const jsBasicsSnap = await getDoc(jsBasicsRef);
        const newJsBasicsThumb = "https://res.cloudinary.com/dz209s6jk/image/upload/v1712224940/LearningPaths/vcu7qvitarxosrblkpld.png";
        const newJsBasicsVideo = "https://www.youtube.com/embed/vEROU2XtPR8";
        const jsBasicsModules = [
          { title: "What is JavaScript?", videoUrl: newJsBasicsVideo },
          { title: "Variables & Constants", videoUrl: newJsBasicsVideo },
          { title: "Primitive Types & Dynamic Typing", videoUrl: newJsBasicsVideo },
          { title: "Objects & Arrays", videoUrl: newJsBasicsVideo },
          { title: "Functions & Types of Functions", videoUrl: newJsBasicsVideo }
        ];
        const jsBasicsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c13"));
        const jsBasicsLessonsSnap = await getDocs(jsBasicsLessonsQuery);

        if (jsBasicsSnap.exists() && (jsBasicsSnap.data().thumbnail !== newJsBasicsThumb || jsBasicsSnap.data().introVideoUrl !== newJsBasicsVideo || jsBasicsLessonsSnap.size !== jsBasicsModules.length)) {
          console.log("Updating JS Basics course thumbnail, video, and lessons...");
          await setDoc(jsBasicsRef, { thumbnail: newJsBasicsThumb, introVideoUrl: newJsBasicsVideo }, { merge: true });
          for (const lessonDoc of jsBasicsLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < jsBasicsModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc13_${i + 1}`), {
              courseId: "c13",
              title: jsBasicsModules[i].title,
              videoUrl: jsBasicsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // --- NEW: Update all quizzes to have 5 questions and explanations ---
        console.log("Checking quizzes for updates...");
        const quizzesSnap = await getDocs(collection(db, "quizzes"));
        for (const quizDoc of quizzesSnap.docs) {
          const quizData = quizDoc.data();
          const questions = quizData.questions || [];
          
          // Check if quiz needs update (less than 5 questions, missing explanation, or placeholder options)
          const needsUpdate = questions.length < 5 || 
                              questions.some((q: any) => !q.explanation) || 
                              (questions[0] && questions[0].options[0] === "Option A") ||
                              (questions[0] && questions[0].options[0] === "To provide a foundational understanding of this topic");
          
          if (needsUpdate) {
            console.log(`Updating quiz: ${quizDoc.id}`);
            const lessonId = quizData.lessonId;
            const lessonSnap = await getDoc(doc(db, "lessons", lessonId));
            const lessonData = lessonSnap.exists() ? lessonSnap.data() : {};
            const lessonTitle = lessonData.title || "this topic";
            const courseId = lessonData.courseId;
            let courseTitle = "this course";
            if (courseId) {
              const courseSnap = await getDoc(doc(db, "courses", courseId));
              if (courseSnap.exists()) {
                courseTitle = courseSnap.data().title;
              }
            }
            
            const updatedQuestions = [
              { 
                id: "1", 
                text: `What is the primary purpose of ${lessonTitle} in the context of ${courseTitle}?`, 
                options: [
                  `To provide a foundational understanding of ${lessonTitle}`,
                  `To implement advanced features of ${lessonTitle}`,
                  `To optimize performance of ${lessonTitle}`,
                  `To debug issues related to ${lessonTitle}`
                ], 
                correctAnswer: 0,
                explanation: `The primary purpose of ${lessonTitle} is to establish a core understanding of the topic, which is essential before moving on to more complex implementations.`
              },
              { 
                id: "2", 
                text: `Which of the following is a key characteristic of ${lessonTitle}?`, 
                options: [
                  "Scalability and efficiency",
                  "Simplicity and ease of use",
                  "Robustness and security",
                  "All of the above"
                ], 
                correctAnswer: 3,
                explanation: `As discussed in the lesson, ${lessonTitle} is designed to be scalable, efficient, simple to use, and robust, making it a versatile tool.`
              },
              { 
                id: "3", 
                text: `How does ${lessonTitle} integrate with other components in ${courseTitle}?`, 
                options: [
                  "It operates independently",
                  "It serves as a middleware layer",
                  "It provides a shared interface",
                  "It acts as a data source"
                ], 
                correctAnswer: 2,
                explanation: `${lessonTitle} typically provides a shared interface that allows different parts of the system to communicate and work together seamlessly.`
              },
              { 
                id: "4", 
                text: `What is a common challenge when working with ${lessonTitle}?`, 
                options: [
                  "Initial configuration complexity",
                  "Resource management",
                  "Error handling and debugging",
                  "Maintaining backward compatibility"
                ], 
                correctAnswer: 2,
                explanation: `One of the most common challenges with ${lessonTitle} is effectively handling errors and debugging issues that arise during implementation.`
              },
              { 
                id: "5", 
                text: `Which statement best describes the best practice for using ${lessonTitle}?`, 
                options: [
                  "Use it only for small-scale projects",
                  "Always follow the latest documentation",
                  "Avoid using it in production environments",
                  "Use it only when absolutely necessary"
                ], 
                correctAnswer: 1,
                explanation: `Following the most up-to-date documentation is a critical best practice to ensure you are using ${lessonTitle} correctly and safely.`
              }
            ];
            
            await setDoc(quizDoc.ref, { questions: updatedQuestions }, { merge: true });
          }
        }
        // --- END: Update all quizzes ---

        // Update React course (c14)
        const reactRef = doc(db, "courses", "c14");
        const reactSnap = await getDoc(reactRef);
        const newReactThumb = "https://cdn-strapi.sayonetech.com/media/Is_React_Js_JS_Frontend_Or_Backend_7b44f24e13.jpg";
        const newReactVideo = "https://www.youtube.com/embed/Wt3isV2irrA";
        const reactModules = [
          { title: "Introduction to React", videoUrl: newReactVideo },
          { title: "Components & Project Structure", videoUrl: newReactVideo },
          { title: "Rendering Lists & Conditional Rendering", videoUrl: newReactVideo },
          { title: "Handling Events & State", videoUrl: newReactVideo },
          { title: "Passing Event Arguments", videoUrl: newReactVideo }
        ];
        const reactLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c14"));
        const reactLessonsSnap = await getDocs(reactLessonsQuery);

        if (reactSnap.exists() && (reactSnap.data().thumbnail !== newReactThumb || reactSnap.data().introVideoUrl !== newReactVideo || reactLessonsSnap.size !== reactModules.length)) {
          console.log("Updating React course thumbnail, video, and lessons...");
          await setDoc(reactRef, { thumbnail: newReactThumb, introVideoUrl: newReactVideo }, { merge: true });
          for (const lessonDoc of reactLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < reactModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc14_${i + 1}`), {
              courseId: "c14",
              title: reactModules[i].title,
              videoUrl: reactModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Node course (c15)
        const nodeRef = doc(db, "courses", "c15");
        const nodeSnap = await getDoc(nodeRef);
        const newNodeThumb = "https://www.orientsoftware.com/Themes/Content/Images/blog/2025-05-26/nodejs-backend-what-is.webp";
        const newNodeVideo = "https://www.youtube.com/embed/g09PoiCob4Y";
        const nodeModules = [
          { title: "Node Architecture & How it Works", videoUrl: newNodeVideo },
          { title: "Node Module System", videoUrl: newNodeVideo },
          { title: "Built-in Modules (Path, OS, FS)", videoUrl: newNodeVideo },
          { title: "Events & EventEmitter", videoUrl: newNodeVideo },
          { title: "HTTP Module & Building a Web Server", videoUrl: newNodeVideo }
        ];
        const nodeLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c15"));
        const nodeLessonsSnap = await getDocs(nodeLessonsQuery);

        if (nodeSnap.exists() && (nodeSnap.data().thumbnail !== newNodeThumb || nodeSnap.data().introVideoUrl !== newNodeVideo || nodeLessonsSnap.size !== nodeModules.length)) {
          console.log("Updating Node course thumbnail, video, and lessons...");
          await setDoc(nodeRef, { thumbnail: newNodeThumb, introVideoUrl: newNodeVideo }, { merge: true });
          for (const lessonDoc of nodeLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < nodeModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc15_${i + 1}`), {
              courseId: "c15",
              title: nodeModules[i].title,
              videoUrl: nodeModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Biology course (c16)
        const bioRef = doc(db, "courses", "c16");
        const bioSnap = await getDoc(bioRef);
        const newBioThumb = "https://png.pngtree.com/png-vector/20221227/ourmid/pngtree-set-of-biology-doodle-lines-for-schools-and-universities-an-overview-of-the-subject-vector-png-image_43468528.jpg";
        const newBioVideo = "https://www.youtube.com/embed/Ry41Z0UOLxk";
        const bioModules = [
          { title: "Introduction to Biology", videoUrl: newBioVideo },
          { title: "Cell Structure & Function", videoUrl: newBioVideo },
          { title: "Genetics & Inheritance", videoUrl: newBioVideo },
          { title: "Evolution & Diversity", videoUrl: newBioVideo },
          { title: "Ecology & Environment", videoUrl: newBioVideo }
        ];
        const bioLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c16"));
        const bioLessonsSnap = await getDocs(bioLessonsQuery);

        if (bioSnap.exists() && (bioSnap.data().thumbnail !== newBioThumb || bioSnap.data().introVideoUrl !== newBioVideo || bioLessonsSnap.size !== bioModules.length)) {
          console.log("Updating Biology course thumbnail, video, and lessons...");
          await setDoc(bioRef, { thumbnail: newBioThumb, introVideoUrl: newBioVideo }, { merge: true });
          for (const lessonDoc of bioLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < bioModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc16_${i + 1}`), {
              courseId: "c16",
              title: bioModules[i].title,
              videoUrl: bioModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Physics course (c17)
        const physicsRef = doc(db, "courses", "c17");
        const physicsSnap = await getDoc(physicsRef);
        const newPhysicsThumb = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQkwcsU5lhB4GHLuev_vsABHKWst5kvknjMxA&s";
        const newPhysicsVideo = "https://www.youtube.com/embed/WVNjE4BPHKc";
        const physicsModules = [
          { title: "Introduction to Physics", videoUrl: newPhysicsVideo },
          { title: "Classical Mechanics", videoUrl: newPhysicsVideo },
          { title: "Thermodynamics", videoUrl: newPhysicsVideo },
          { title: "Electromagnetism", videoUrl: newPhysicsVideo },
          { title: "Modern Physics", videoUrl: newPhysicsVideo }
        ];
        const physicsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c17"));
        const physicsLessonsSnap = await getDocs(physicsLessonsQuery);

        if (physicsSnap.exists() && (physicsSnap.data().thumbnail !== newPhysicsThumb || physicsSnap.data().introVideoUrl !== newPhysicsVideo || physicsLessonsSnap.size !== physicsModules.length)) {
          console.log("Updating Physics course thumbnail, video, and lessons...");
          await setDoc(physicsRef, { thumbnail: newPhysicsThumb, introVideoUrl: newPhysicsVideo }, { merge: true });
          for (const lessonDoc of physicsLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < physicsModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc17_${i + 1}`), {
              courseId: "c17",
              title: physicsModules[i].title,
              videoUrl: physicsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Chemistry course (c18)
        const chemRef = doc(db, "courses", "c18");
        const chemSnap = await getDoc(chemRef);
        const newChemThumb = "https://www.meritstore.in/wp-content/uploads/2016/12/10-reasons-to-love-Chemistry.png";
        const newChemVideo = "https://www.youtube.com/embed/5iTOphGnCtg";
        const chemModules = [
          { title: "Introduction to Chemistry", videoUrl: newChemVideo },
          { title: "Atomic Structure", videoUrl: newChemVideo },
          { title: "Chemical Bonding", videoUrl: newChemVideo },
          { title: "Reactions & Stoichiometry", videoUrl: newChemVideo },
          { title: "Organic Chemistry Basics", videoUrl: newChemVideo }
        ];
        const chemLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c18"));
        const chemLessonsSnap = await getDocs(chemLessonsQuery);

        if (chemSnap.exists() && (chemSnap.data().thumbnail !== newChemThumb || chemSnap.data().introVideoUrl !== newChemVideo || chemLessonsSnap.size !== chemModules.length)) {
          console.log("Updating Chemistry course thumbnail, video, and lessons...");
          await setDoc(chemRef, { thumbnail: newChemThumb, introVideoUrl: newChemVideo }, { merge: true });
          for (const lessonDoc of chemLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < chemModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc18_${i + 1}`), {
              courseId: "c18",
              title: chemModules[i].title,
              videoUrl: chemModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Maths course (c8)
        const mathRef = doc(db, "courses", "c8");
        const mathSnap = await getDoc(mathRef);
        const newMathThumb = "https://static.vecteezy.com/system/resources/previews/025/361/817/non_2x/mathematics-outline-horizontal-banner-math-science-linear-illustration-vector.jpg";
        const newMathVideo = "https://www.youtube.com/embed/OmJ-4B-mS-Y";
        const mathModules = [
          { title: "Algebra Fundamentals", videoUrl: newMathVideo },
          { title: "Geometry & Trigonometry", videoUrl: newMathVideo },
          { title: "Calculus Basics", videoUrl: newMathVideo },
          { title: "Probability & Statistics", videoUrl: newMathVideo },
          { title: "Linear Algebra Introduction", videoUrl: newMathVideo }
        ];
        const mathLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c8"));
        const mathLessonsSnap = await getDocs(mathLessonsQuery);

        if (mathSnap.exists() && (mathSnap.data().thumbnail !== newMathThumb || mathSnap.data().introVideoUrl !== newMathVideo || mathLessonsSnap.size !== mathModules.length)) {
          console.log("Updating Maths course thumbnail, video, and lessons...");
          await setDoc(mathRef, { thumbnail: newMathThumb, introVideoUrl: newMathVideo }, { merge: true });
          for (const lessonDoc of mathLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < mathModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc8_${i + 1}`), {
              courseId: "c8",
              title: mathModules[i].title,
              videoUrl: mathModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update AI Basics course (c6)
        const aiBasicsRef = doc(db, "courses", "c6");
        const aiBasicsSnap = await getDoc(aiBasicsRef);
        const newAiBasicsThumb = "https://cdn.shopaccino.com/igmguru/products/ai-fundamentals-course-online-4506403674863236_m.jpg?v=547";
        const newAiBasicsVideo = "https://www.youtube.com/embed/rqqzwIysWJ0";
        const aiBasicsModules = [
          { title: "Introduction to AI", videoUrl: newAiBasicsVideo },
          { title: "Machine Learning Basics", videoUrl: newAiBasicsVideo },
          { title: "Neural Networks", videoUrl: newAiBasicsVideo },
          { title: "Ethics in AI", videoUrl: newAiBasicsVideo },
          { title: "AI Applications", videoUrl: newAiBasicsVideo }
        ];
        const aiBasicsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c6"));
        const aiBasicsLessonsSnap = await getDocs(aiBasicsLessonsQuery);

        if (aiBasicsSnap.exists() && (aiBasicsSnap.data().thumbnail !== newAiBasicsThumb || aiBasicsSnap.data().introVideoUrl !== newAiBasicsVideo || aiBasicsLessonsSnap.size !== aiBasicsModules.length)) {
          console.log("Updating AI Basics course thumbnail, video, and lessons...");
          await setDoc(aiBasicsRef, { thumbnail: newAiBasicsThumb, introVideoUrl: newAiBasicsVideo }, { merge: true });
          for (const lessonDoc of aiBasicsLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < aiBasicsModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc6_${i + 1}`), {
              courseId: "c6",
              title: aiBasicsModules[i].title,
              videoUrl: aiBasicsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Cyber Security course (c7)
        const cyberRef = doc(db, "courses", "c7");
        const cyberSnap = await getDoc(cyberRef);
        const newCyberThumb = "https://bis-dev.com/wp-content/uploads/2024/11/Cyber-Security.jpeg";
        const newCyberVideo = "https://www.youtube.com/embed/hM73lbxL1lI";
        const cyberModules = [
          { title: "Introduction to Cyber Security", videoUrl: newCyberVideo },
          { title: "Network Security", videoUrl: newCyberVideo },
          { title: "Cryptography", videoUrl: newCyberVideo },
          { title: "Web Security", videoUrl: newCyberVideo },
          { title: "Ethical Hacking Basics", videoUrl: newCyberVideo }
        ];
        const cyberLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c7"));
        const cyberLessonsSnap = await getDocs(cyberLessonsQuery);

        if (cyberSnap.exists() && (cyberSnap.data().thumbnail !== newCyberThumb || cyberSnap.data().introVideoUrl !== newCyberVideo || cyberLessonsSnap.size !== cyberModules.length)) {
          console.log("Updating Cyber Security course thumbnail, video, and lessons...");
          await setDoc(cyberRef, { thumbnail: newCyberThumb, introVideoUrl: newCyberVideo }, { merge: true });
          for (const lessonDoc of cyberLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < cyberModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc7_${i + 1}`), {
              courseId: "c7",
              title: cyberModules[i].title,
              videoUrl: cyberModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Data Science course (c9)
        const dataScienceRef = doc(db, "courses", "c9");
        const dataScienceSnap = await getDoc(dataScienceRef);
        const newDataScienceThumb = "https://thedatascientist.com/wp-content/uploads/2025/08/Data-Science.jpg";
        const newDataScienceVideo = "https://www.youtube.com/embed/ua-CiDNNj30";
        const dataScienceModules = [
          { title: "Introduction to Data Science", videoUrl: newDataScienceVideo },
          { title: "Data Visualization", videoUrl: newDataScienceVideo },
          { title: "Statistical Analysis", videoUrl: newDataScienceVideo },
          { title: "Big Data Tools", videoUrl: newDataScienceVideo },
          { title: "Data Cleaning & Preprocessing", videoUrl: newDataScienceVideo }
        ];
        const dataScienceLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c9"));
        const dataScienceLessonsSnap = await getDocs(dataScienceLessonsQuery);

        if (dataScienceSnap.exists() && (dataScienceSnap.data().thumbnail !== newDataScienceThumb || dataScienceSnap.data().introVideoUrl !== newDataScienceVideo || dataScienceLessonsSnap.size !== dataScienceModules.length)) {
          console.log("Updating Data Science course thumbnail, video, and lessons...");
          await setDoc(dataScienceRef, { thumbnail: newDataScienceThumb, introVideoUrl: newDataScienceVideo }, { merge: true });
          for (const lessonDoc of dataScienceLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < dataScienceModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc9_${i + 1}`), {
              courseId: "c9",
              title: dataScienceModules[i].title,
              videoUrl: dataScienceModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update AIML course (c19)
        const aimlRef = doc(db, "courses", "c19");
        const aimlSnap = await getDoc(aimlRef);
        const newAimlThumb = "https://avatars.githubusercontent.com/u/140019143?s=280&v=4";
        const newAimlVideo = "https://www.youtube.com/embed/N8svLoC2eNA";
        const aimlModules = [
          { title: "Introduction to AIML", videoUrl: newAimlVideo },
          { title: "Supervised Learning", videoUrl: newAimlVideo },
          { title: "Unsupervised Learning", videoUrl: newAimlVideo },
          { title: "Deep Learning Basics", videoUrl: newAimlVideo },
          { title: "Neural Networks & Computer Vision", videoUrl: newAimlVideo }
        ];
        const aimlLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c19"));
        const aimlLessonsSnap = await getDocs(aimlLessonsQuery);

        if (aimlSnap.exists() && (aimlSnap.data().thumbnail !== newAimlThumb || aimlSnap.data().introVideoUrl !== newAimlVideo || aimlLessonsSnap.size !== aimlModules.length)) {
          console.log("Updating AIML course thumbnail, video, and lessons...");
          await setDoc(aimlRef, { thumbnail: newAimlThumb, introVideoUrl: newAimlVideo }, { merge: true });
          for (const lessonDoc of aimlLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < aimlModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc19_${i + 1}`), {
              courseId: "c19",
              title: aimlModules[i].title,
              videoUrl: aimlModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update IoT course (c20)
        const iotRef = doc(db, "courses", "c20");
        const iotSnap = await getDoc(iotRef);
        const newIotThumb = "https://kineis.com/wp-content/uploads/2025/03/IoT-internet-of-things.jpg";
        const newIotVideo = "https://www.youtube.com/embed/b7GC4Zr74M0";
        const iotModules = [
          { title: "IoT Architecture", videoUrl: newIotVideo },
          { title: "Sensors & Actuators", videoUrl: newIotVideo },
          { title: "IoT Communication Protocols", videoUrl: newIotVideo },
          { title: "Cloud Integration", videoUrl: newIotVideo },
          { title: "IoT Security", videoUrl: newIotVideo }
        ];
        const iotLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c20"));
        const iotLessonsSnap = await getDocs(iotLessonsQuery);

        if (iotSnap.exists() && (iotSnap.data().thumbnail !== newIotThumb || iotSnap.data().introVideoUrl !== newIotVideo || iotLessonsSnap.size !== iotModules.length)) {
          console.log("Updating IoT course thumbnail, video, and lessons...");
          await setDoc(iotRef, { thumbnail: newIotThumb, introVideoUrl: newIotVideo }, { merge: true });
          for (const lessonDoc of iotLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < iotModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc20_${i + 1}`), {
              courseId: "c20",
              title: iotModules[i].title,
              videoUrl: iotModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update Robotics course (c21)
        const roboticsRef = doc(db, "courses", "c21");
        const roboticsSnap = await getDoc(roboticsRef);
        const newRoboticsThumb = "https://www.stemrobo.com/wp-content/uploads/2024/01/blog-24.jpg";
        const newRoboticsVideo = "https://www.youtube.com/embed/uNfUAJBuZ0s";
        const roboticsModules = [
          { title: "Introduction to Robotics", videoUrl: newRoboticsVideo },
          { title: "Sensors and Perception", videoUrl: newRoboticsVideo },
          { title: "Actuation and Movement", videoUrl: newRoboticsVideo },
          { title: "Robot Programming", videoUrl: newRoboticsVideo },
          { title: "Robotics Applications", videoUrl: newRoboticsVideo }
        ];
        const roboticsLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c21"));
        const roboticsLessonsSnap = await getDocs(roboticsLessonsQuery);

        if (roboticsSnap.exists() && (roboticsSnap.data().thumbnail !== newRoboticsThumb || roboticsSnap.data().introVideoUrl !== newRoboticsVideo || roboticsLessonsSnap.size !== roboticsModules.length)) {
          console.log("Updating Robotics course thumbnail, video, and lessons...");
          await setDoc(roboticsRef, { thumbnail: newRoboticsThumb, introVideoUrl: newRoboticsVideo }, { merge: true });
          for (const lessonDoc of roboticsLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < roboticsModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc21_${i + 1}`), {
              courseId: "c21",
              title: roboticsModules[i].title,
              videoUrl: roboticsModules[i].videoUrl,
              order: i + 1
            });
          }
        }

        // Update NLP course (c22)
        const nlpRef = doc(db, "courses", "c22");
        const nlpSnap = await getDoc(nlpRef);
        const newNlpThumb = "https://www.blumeglobal.com/media/wp-content/uploads/2018/11/NLP-image-scaled.jpg?v=1da48718886f060";
        const newNlpVideo = "https://www.youtube.com/embed/SNG7yLLh_lA";
        const nlpModules = [
          { title: "Text Preprocessing", videoUrl: newNlpVideo },
          { title: "Word Embeddings", videoUrl: newNlpVideo },
          { title: "Sequence Models", videoUrl: newNlpVideo },
          { title: "Transformers & LLMs", videoUrl: newNlpVideo },
          { title: "Sentiment Analysis", videoUrl: newNlpVideo }
        ];
        const nlpLessonsQuery = query(collection(db, "lessons"), where("courseId", "==", "c22"));
        const nlpLessonsSnap = await getDocs(nlpLessonsQuery);

        if (nlpSnap.exists() && (nlpSnap.data().thumbnail !== newNlpThumb || nlpSnap.data().introVideoUrl !== newNlpVideo || nlpLessonsSnap.size !== nlpModules.length)) {
          console.log("Updating NLP course thumbnail, video, and lessons...");
          await setDoc(nlpRef, { thumbnail: newNlpThumb, introVideoUrl: newNlpVideo }, { merge: true });
          for (const lessonDoc of nlpLessonsSnap.docs) { await deleteDoc(lessonDoc.ref); }
          for (let i = 0; i < nlpModules.length; i++) {
            await setDoc(doc(db, "lessons", `lc22_${i + 1}`), {
              courseId: "c22",
              title: nlpModules[i].title,
              videoUrl: nlpModules[i].videoUrl,
              order: i + 1
            });
          }
        }
      }
    } catch (e) {
      console.error("Auto-seed check failed:", e);
    }
  });
} catch (error) {
  console.error("CRITICAL: Server failed to start:", error);
}
}

startServer();
