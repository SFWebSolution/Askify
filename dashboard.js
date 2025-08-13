// ===== Firebase Imports =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ===== Firebase Config =====
const firebaseConfig = {
  apiKey: "AIzaSyB2ICEhJa2wdwLEpjAmiubsKD5h_qz4rsw",
  authDomain: "askify-c1734.firebaseapp.com",
  projectId: "askify-c1734",
  storageBucket: "askify-c1734.appspot.com",
  messagingSenderId: "598567539886",
  appId: "1:598567539886:web:5dc5c2f1b0196f4ddc493f"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ===== Check Login =====
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
  } else {
    document.querySelector(".chat-header p").textContent = user.email;
    loadChatHistory(user.uid);
  }
});

// ===== DOM Elements =====
const form = document.getElementById("chat-form");
const input = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const logoutBtn = document.getElementById("logout");
const newChatBtn = document.querySelector(".new-chat");

// ===== Logout =====
logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "login.html";
});

// ===== Clear Chat =====
newChatBtn.addEventListener("click", () => {
  chatBox.innerHTML = "";
});

// ===== Typing Effect =====
function typeWriter(text, element) {
  let i = 0;
  const speed = 20;
  function type() {
    if (i < text.length) {
      element.innerHTML += text.charAt(i);
      i++;
      setTimeout(type, speed);
    }
  }
  type();
}

// ===== Save Message to Firestore =====
async function saveMessage(userId, sender, text) {
  try {
    await addDoc(collection(db, "chats"), {
      userId,
      sender, // "user" or "ai"
      text,
      createdAt: serverTimestamp()
    });
    console.log(`✅ Message saved: ${sender} - ${text}`);
  } catch (error) {
    console.error("❌ Error saving message:", error);
  }
}

// ===== API Keys =====
const tavilyKey = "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";
const cohereKey = "cE4XbsN598vJLhDP1IzpJPqwyFnkL0lCNBmn0G5v";

// ===== Tavily Search =====
async function searchTavily(query) {
  if (!query.trim()) return "I could not find the information.";
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${tavilyKey}`
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        include_answer: true
      })
    });
    if (!response.ok) return "I could not find the information.";
    const data = await response.json();
    console.log("✅ Tavily raw response:", data);
    return data.answer || "I could not find the information.";
  } catch (err) {
    console.error("❌ Tavily Fetch Error:", err);
    return "I could not find the information.";
  }
}

// ===== Cohere AI =====
async function askCohere(question, context) {
  try {
    const response = await fetch("https://api.cohere.ai/v1/generate", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${cohereKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "command-r-plus",
        prompt: `Using the following info, answer the question:\n\n${context}\n\nQuestion: ${question}`,
        max_tokens: 200
      })
    });
    if (!response.ok) return "AI could not answer.";
    const data = await response.json();
    console.log("✅ Cohere raw response:", data);
    return data.generations?.[0]?.text?.trim() || "AI could not answer.";
  } catch (err) {
    console.error("❌ Cohere Fetch Error:", err);
    return "AI could not answer.";
  }
}

// ===== Main AI Function =====
async function getAnswer(question) {
  console.log(`🔍 Question: ${question}`);
  const tavilyData = await searchTavily(question);
  const aiAnswer = await askCohere(question, tavilyData);
  console.log("💡 Final AI Answer:", aiAnswer);
  return aiAnswer;
}

// ===== Form Submit =====
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  const question = input.value.trim();
  if (!question || !user) return;

  input.value = "";

  // Show user message
  const userMsg = document.createElement("div");
  userMsg.className = "user-msg";
  userMsg.textContent = question;
  chatBox.appendChild(userMsg);
  await saveMessage(user.uid, "user", question);

  // Show AI typing
  const aiMsg = document.createElement("div");
  aiMsg.className = "ai-msg typing";
  chatBox.appendChild(aiMsg);

  // Get AI response
  const response = await getAnswer(question);

  // Display AI response
  aiMsg.classList.remove("typing");
  typeWriter(response, aiMsg);
  await saveMessage(user.uid, "ai", response);
});

// ===== Load Chat History =====
async function loadChatHistory(userId) {
  try {
    const q = query(collection(db, "chats"), orderBy("createdAt", "asc"));
    const snapshot = await getDocs(q);
    snapshot.forEach((doc) => {
      const data = doc.data();
      if (data.userId === userId) {
        const msg = document.createElement("div");
        msg.className = data.sender === "user" ? "user-msg" : "ai-msg";
        msg.textContent = data.text;
        chatBox.appendChild(msg);
      }
    });
  } catch (e) {
    console.error("History load error:", e);
  }
}