import { messagesProxiedConstuctor } from "./lib/messages.js";

const API = "http://localhost:8033/v1/chat/completions";
const MODEL = "/home/em-/AI/LFM3-1.7B-Q6_K.gguf";
const HARDCODED_LAST_ELM_ID = document.querySelectorAll("[menu-btn-order]").length;

let isGenerating = false;

const messages = messagesProxiedConstuctor([
  {
    role: "system",
    content:
      "You are Eden, an assistant built into the user's computer. You currently have no tools and can only speak to the user. More will be added later.",
  },
], (updated) => {
  // TODO: Make sessions save under id (from amount of active sessions + 1, so session0, sesision1, session2)
  console.log(updated)
})

const chatInput = document.getElementById("chatInput");
const output = document.getElementById("output");

function scrollToBottom() {
  output.scrollTop = output.scrollHeight;
}


function addMessage(role, content = "") {
  const message = document.createElement("p");

  message.className = `message ${role}`;
  if (role == "assistant") {
    message.textContent = `Eden: ${content}`;
  } else {
    message.textContent = `${role}: ${content}`;
  }

  output.appendChild(message);
  scrollToBottom();

  return message;
}

function createSelector() {
  let menu = document.getElementById("menu");
  menu.style = "display: block;";
  menu.setAttribute("menu-open", true);
}

function closeActive() {
  let things = document.querySelectorAll(".closeable");
  for (let i = 0; i < things.length; i++) {
    things[i].style = "display: none;";
  }
}

async function fetchApi(messages, stream, temp, maxTokens) {
  let res = await fetch(API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: messages,
      stream: stream,
      temperature: temp,
      max_tokens: maxTokens,
    }),
  });
  if (!res.ok) {
    const errorText = await response.text();
    throw new Error(`HTTP ${response.status}: ${errorText}`);
    return;
  }
  if (!res.body) {
    throw new Error("Response has no readable stream.");
    return;
  }
  return res;
}

async function submit(val) {
  if (isGenerating || !val.trim()) return;
  isGenerating = true;

  messages.push({
    role: "User",
    content: val,
  });

  addMessage("User", val);

  const assistantMessage = addMessage("assistant");
  // Init w/ name. Can update later
  let fullResponse = "Eden: ";

  try {
    const response = await fetchApi(messages, true, 0.1, 2048);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let finished = false;

    while (!finished) {
      const { value, done } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      const lines = buffer.split("\n");

      // Keep incomplete lines for the next read.
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmedLine = line.trim();

        if (!trimmedLine.startsWith("data:")) {
          continue;
        }

        const data = trimmedLine.slice(5).trim();

        if (data === "[DONE]") {
          finished = true;
          break;
        }

        if (!data) continue;

        let chunk;

        try {
          chunk = JSON.parse(data);
        } catch (err) {
          console.error("Error parsing SSE chunk:", err);
          continue;
        }

        const choice = chunk.choices?.[0];

        // Standard OpenAI-compatible streaming response.
        const token = choice?.delta?.content;

        if (typeof token === "string" && token.length > 0) {
          fullResponse += token;
          assistantMessage.textContent = fullResponse;
          scrollToBottom();
        }

        // Handle servers that send a finish_reason.
        if (choice?.finish_reason) {
          finished = true;
          break;
        }
      }
    }

    // Flush any remaining decoder data.
    buffer += decoder.decode();

    // Save the completed assistant response.
    messages.push({
      role: "assistant",
      content: fullResponse,
    });

    if (!fullResponse) {
      assistantMessage.textContent = "No response received from the model.";
    }
  } catch (error) {
    assistantMessage.textContent = "Error: " + error.message;
    // TODO: Impl custom CSS for failed msgs
    assistantMessage.classList.add("error");

    console.error("Chat error:", error);

    messages.pop();

    // If its empty chuck it
    if (!fullResponse) {
      assistantMessage.textContent = "Error: " + error.message;
    }
  } finally {
    isGenerating = false;
    scrollToBottom();
    chatInput.focus();
  }
}

chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();

    const value = chatInput.value.trim();

    if (value && !isGenerating) {
      chatInput.value = "";
      submit(value);
    }
  }
});

document.body.addEventListener("keydown", (e) => {
  if (e.altKey && e.key == "q") {
    e.preventDefault();
    createSelector();
  }
  if (e.key == "Escape") {
    closeActive();
  }
  if (document.getElementById("menu").getAttribute("menu-open") == "true") {
    if (
      e.key == "Enter" &&
      document.getElementById("menu").getAttribute("menu-open") == "true"
    ) {
      //e.preventDefault()
      //document.querySelector(".selected")
    } else if (e.key == "ArrowUp" || e.key == "ArrowDown") {
      let current = document.querySelector(".selected");
      let currentId = parseInt(current.getAttribute("menu-btn-order"));
      let next;
      if (e.key == "ArrowDown") {
        next = HARDCODED_LAST_ELM_ID == currentId ? 1 : currentId + 1;
      } else {
        next = currentId == 1 ? HARDCODED_LAST_ELM_ID : currentId - 1;
      }
      let nextElm = document.querySelector(`[menu-btn-order="${next}"]`);
      current.classList.remove("selected");
      nextElm.classList.add("selected");
    }
  }
});
