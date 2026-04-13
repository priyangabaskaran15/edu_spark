import admin from 'firebase-admin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

admin.initializeApp();
const db = admin.firestore();

async function checkResource() {
  const doc = await db.collection('resources').doc('res_pdf_1').get();
  console.log(doc.data());
}

checkResource();
