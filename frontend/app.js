const API_URL = `${CONFIG.API_BASE_URL}/api/todos`;
const AUTH_URL = `${CONFIG.API_BASE_URL}/api/directory`;
const WS_URL = `${CONFIG.WS_BASE_URL}/ws`;

const authSection = document.querySelector("#auth-section");
const appSection = document.querySelector("#app-section");

const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const logoutButton = document.querySelector("#logout-button");
const userEmail = document.querySelector("#user-email");



const form = document.querySelector("#todo-form");
const input = document.querySelector("#todo-input");
const list = document.querySelector("#todo-list");
const count = document.querySelector("#todo-count");
const emptyState = document.querySelector("#empty-state");
const connection = document.querySelector("#connection");

let currentUser = null;
let wsActive = false;

let todos = [];
let ws;

let isSyncing = false;
let pendingEvents = [];

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "include",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Request failed");
  }

  return result.data;
}


async function checkAuth() {
  try {
    const user = await apiRequest(`${AUTH_URL}/me`);
    startApp(user);
  } catch {
    showLogin();
  }
}

function showLogin() {
  currentUser = null;
  wsActive = false;

  if (ws) {
    ws.close();
    ws = null;
  }

  authSection.hidden = false;
  appSection.hidden = true;
}

function startApp(user) {
  currentUser = user;
  authSection.hidden = true;
  appSection.hidden = false;

  userEmail.textContent = user.email;

  if (!wsActive) {
    wsActive = true;
    connectWebSocket();
  }
}

function renderTodos() {
  list.innerHTML = "";

  count.textContent = `${todos.length} task${todos.length === 1 ? "" : "s"}`;
  emptyState.hidden = todos.length > 0;

  for (const todo of todos) {
    const item = document.createElement("li");
    item.className = `todo-item ${todo.completed ? "completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;

    checkbox.addEventListener("change", async () => {
      try {
        await apiRequest(API_URL, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: todo.id,
            completed: checkbox.checked,
          }),
        });
      } catch (error) {
        alert(error.message);
      }
    });

    const title = document.createElement("span");
    title.textContent = todo.title;

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "delete-button";

    deleteButton.addEventListener("click", async () => {
      try {
        await apiRequest(API_URL, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: todo.id }),
        });
      } catch (error) {
        alert(error.message);
      }
    });

    item.append(checkbox, title, deleteButton);
    list.append(item);
  }
}

async function loadTodos() {
  todos = await apiRequest(API_URL);
  renderTodos();
}

function connectWebSocket() {
  ws = new WebSocket(WS_URL);

  ws.onopen = async () => {
    connection.className = "connection connected";
    connection.lastChild.textContent = "Connected";

    // Fetch the latest database state after connecting.
    isSyncing = true;
    pendingEvents = [];

    try {
      await loadTodos();

      // Apply events received while loading the snapshot.
      for (const message of pendingEvents) {
        handleRealtimeEvent(message);
      }
    } catch (error) {
      console.error("Synchronization failed:", error);
    } finally {
      isSyncing = false;
      pendingEvents = [];
    }
  };

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);

    if (isSyncing) {
      pendingEvents.push(message);
      return;
    }

    handleRealtimeEvent(message);
  };

  ws.onerror = (error) => {
    console.error("WebSocket error:", error);
  };


  ws.onclose = () => {
    connection.className = "connection disconnected";
    connection.lastChild.textContent = "Disconnected";

    if (wsActive) {
      setTimeout(() => {
        if (wsActive) connectWebSocket();
      }, 2000);
    }
  };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = input.value.trim();
  if (!title) return;

  try {
    await apiRequest(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });

    input.value = "";
  } catch (error) {
    alert(error.message);
  }
});

function handleRealtimeEvent(message) {
  const todo = message.data;

  if (message.type === "todo_created") {
    if (!todos.some((item) => item.id === todo.id)) {
      todos = [todo, ...todos];
    }
  }

  if (message.type === "todo_updated") {
    todos = todos.map((item) =>
      item.id === todo.id ? todo : item
    );
  }

  if (message.type === "todo_deleted") {
    todos = todos.filter((item) => item.id !== todo.id);
  }

  renderTodos();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    const result = await apiRequest(`${AUTH_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.querySelector("#login-email").value,
        password: document.querySelector("#login-password").value,
      }),
    });

    startApp(result);
    loginForm.reset();
  } catch (error) {
    alert(error.message);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    await apiRequest(`${AUTH_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.querySelector("#register-email").value,
        password: document.querySelector("#register-password").value,
      }),
    });

    alert("Account created! You can now log in.");
    registerForm.reset();
  } catch (error) {
    alert(error.message);
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    await apiRequest(`${AUTH_URL}/logout`, {
      method: "POST",
    });

    showLogin();
  } catch (error) {
    alert(error.message);
  }
});

checkAuth();
