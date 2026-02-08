// Keep track of the current chat and the fetch controller for stopping the stream
let currentChat = "Default Chat";
let chats = {};
let controller = null;  // To store the AbortController for fetch

// Initialize chats from localStorage with error handling
try {
    const storedChats = localStorage.getItem("chats");
    console.log("Raw chats from localStorage:", storedChats);
    chats = storedChats ? JSON.parse(storedChats) : {};
    console.log("Parsed chats:", chats);
} catch (error) {
    console.error("Error parsing chats from localStorage:", error);
    chats = {};
}

// Ensure Default Chat exists if chats is empty or invalid
if (!chats || Object.keys(chats).length === 0) {
    chats = { "Default Chat": { type: "coding", history: [] } };
    localStorage.setItem("chats", JSON.stringify(chats));
    console.log("Initialized Default Chat because localStorage was empty or invalid.");
}

document.getElementById("code-form").addEventListener("submit", async function (event) {
    event.preventDefault();

    const prompt = document.getElementById("prompt").value;
    const model = document.getElementById("model").value;
    const chatType = document.getElementById("chat-type").value;
    const file = document.getElementById("file").files[0];
    const responseDiv = document.getElementById("response");
    const spinner = document.getElementById("spinner");
    const stopBtn = document.getElementById("stop-btn");
    responseDiv.innerHTML = "";
    spinner.style.display = "block";
    stopBtn.style.display = "block";  // Show the Stop button

    // Hide the copy button while loading
    const copyResponseBtn = document.getElementById("copy-response-btn");
    copyResponseBtn.style.display = "none";

    let streamEndedSuccessfully = false;
    let fullResponse = "";

    // Get the conversation history for the current chat
    const chatData = chats[currentChat] || { type: "coding", history: [] };
    const history = chatData.history || [];

    // Create FormData to send prompt, model, chat type, history, and file
    const formData = new FormData();
    formData.append("prompt", prompt);
    formData.append("model", model);
    formData.append("chat_type", chatType);
    formData.append("history", JSON.stringify(history));
    if (file) {
        formData.append("file", file);
    }

    // Create an AbortController to allow stopping the fetch request
    controller = new AbortController();
    const signal = controller.signal;

    try {
        const response = await fetch("/code", {
            method: "POST",
            body: formData,
            signal: signal
        });

        if (!response.ok) {
            throw new Error("Network response was not ok");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                streamEndedSuccessfully = true;
                break;
            }

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n\n");
            for (const line of lines) {
                if (line.startsWith("data: ")) {
                    const data = JSON.parse(line.substring(6));
                    if (data.error) {
                        responseDiv.innerHTML = `<p style="color: red;">Error: ${data.error}</p>`;
                        spinner.style.display = "none";
                        stopBtn.style.display = "none";
                        return;
                    }
                    if ("response" in data) {
                        let formattedResponse = data.response;
                        // Replace triple backticks with Prism.js-compatible tags for code highlighting
                        if (formattedResponse.includes("```")) {
                            formattedResponse = formattedResponse.replace(/```dart\n([\s\S]*?)\n```/g, '<pre><code class="language-dart">$1</code></pre>');
                            formattedResponse = formattedResponse.replace(/```\n([\s\S]*?)\n```/g, '<pre><code class="language-dart">$1</code></pre>');
                        }
                        responseDiv.innerHTML += formattedResponse;
                        Prism.highlightAll();  // Highlight code snippets
                        fullResponse += data.response;
                        responseDiv.scrollTop = responseDiv.scrollHeight;
                        responseDiv.style.display = "block";
                    }
                }
            }
        }

        // Save the conversation to localStorage under the current chat
        chats[currentChat].history.push({ prompt, model, response: fullResponse });
        localStorage.setItem("chats", JSON.stringify(chats));
        displayHistory();
        // Show the copy response button
        copyResponseBtn.style.display = "block";
    } catch (error) {
        if (error.name === "AbortError") {
            responseDiv.innerHTML += "<p style='color: orange;'>Response generation stopped by user.</p>";
        } else {
            responseDiv.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
        }
    } finally {
        spinner.style.display = "none";
        stopBtn.style.display = "none";
        controller = null;
    }
});

document.getElementById("stop-btn").addEventListener("click", function () {
    const responseDiv = document.getElementById("response");
    const spinner = document.getElementById("spinner");
    const stopBtn = document.getElementById("stop-btn");

    if (controller) {
        controller.abort();
        controller = null;
        spinner.style.display = "none";
        stopBtn.style.display = "none";
    }
});

document.getElementById("clear-btn").addEventListener("click", function () {
    document.getElementById("prompt").value = "";
    document.getElementById("file").value = "";  // Clear the file input
    document.getElementById("response").innerHTML = "Response will appear here...";
    document.getElementById("spinner").style.display = "none";
    document.getElementById("stop-btn").style.display = "none";
    document.getElementById("copy-response-btn").style.display = "none";
});

document.getElementById("copy-response-btn").addEventListener("click", function () {
    const responseDiv = document.getElementById("response");
    const text = responseDiv.innerText;  // Get the plain text of the response
    navigator.clipboard.writeText(text).then(() => {
        alert("Response copied to clipboard!");
    }).catch(err => {
        console.error("Failed to copy response:", err);
    });
});

document.getElementById("new-chat-btn").addEventListener("click", function () {
    const chatName = document.getElementById("new-chat-name").value.trim();
    const chatType = document.getElementById("chat-type").value;
    if (chatName) {
        currentChat = chatName;
        if (!chats[currentChat]) {
            chats[currentChat] = { type: chatType, history: [] };
            localStorage.setItem("chats", JSON.stringify(chats));
        }
        updateChatDropdown();
        displayHistory();
        document.getElementById("new-chat-name").value = "";  // Clear the input
        document.getElementById("response").innerHTML = "Response will appear here...";
        document.getElementById("stop-btn").style.display = "none";
        document.getElementById("copy-response-btn").style.display = "none";
    } else {
        alert("Please enter a chat name.");
    }
});

document.getElementById("chat-select").addEventListener("change", function () {
    currentChat = this.value;
    displayHistory();
    document.getElementById("response").innerHTML = "Response will appear here...";
    document.getElementById("stop-btn").style.display = "none";
    document.getElementById("copy-response-btn").style.display = "none";
});

document.getElementById("delete-chat-btn").addEventListener("click", function () {
    if (confirm(`Are you sure you want to delete the chat "${currentChat}"? This action cannot be undone.`)) {
        delete chats[currentChat];  // Remove the current chat

        // If no chats remain, create a new Default Chat
        if (Object.keys(chats).length === 0) {
            currentChat = "Default Chat";
            chats[currentChat] = { type: "coding", history: [] };
        } else {
            // Switch to the first available chat
            currentChat = Object.keys(chats)[0];
        }

        localStorage.setItem("chats", JSON.stringify(chats));
        updateChatDropdown();
        displayHistory();
        document.getElementById("response").innerHTML = "Response will appear here...";
        document.getElementById("stop-btn").style.display = "none";
        document.getElementById("copy-response-btn").style.display = "none";
    }
});

function updateChatDropdown() {
    const chatSelect = document.getElementById("chat-select");
    chatSelect.innerHTML = "";
    Object.keys(chats).forEach(chat => {
        const option = document.createElement("option");
        option.value = chat;
        option.text = chat;
        if (chat === currentChat) {
            option.selected = true;
        }
        chatSelect.appendChild(option);
    });
    console.log("Updated chat dropdown with chats:", Object.keys(chats));
}

function displayHistory() {
    const chatData = chats[currentChat] || { type: "coding", history: [] };
    const history = chatData.history || [];
    const historyDiv = document.createElement("div");
    historyDiv.id = "history";
    historyDiv.innerHTML = `<h2>Conversation History for ${currentChat}</h2>`;
    // Reverse the history array to show the most recent entry at the top
    history.slice().reverse().forEach((entry, index) => {
        // Adjust the index for display (since we're reversing, we need to calculate the original index)
        const originalIndex = history.length - 1 - index;
        // Replace line breaks with <br> tags and preserve HTML content
        const formattedResponse = entry.response.replace(/\n/g, '<br>');
        historyDiv.innerHTML += `
            <div class="history-entry" style="border: 1px solid #ddd; padding: 10px; margin: 10px 0;">
                <p><strong>Prompt ${originalIndex + 1}:</strong> ${entry.prompt}</p>
                <p><strong>Model:</strong> ${entry.model}</p>
                <p><strong>Response:</strong></p>
                <div class="history-response">${formattedResponse}</div>
                <button class="copy-btn" data-index="${originalIndex}">Copy</button>
                <button class="delete-btn" data-index="${originalIndex}">Delete</button>
            </div>
        `;
    });
    const existingHistory = document.getElementById("history");
    if (existingHistory) {
        existingHistory.remove();
    }
    document.body.appendChild(historyDiv);

    // Add event listeners for copy and delete buttons
    document.querySelectorAll(".copy-btn").forEach(button => {
        button.addEventListener("click", function () {
            const index = this.getAttribute("data-index");
            const history = chats[currentChat].history || [];
            const response = history[index].response;
            // Strip HTML tags for copying
            const tempDiv = document.createElement("div");
            tempDiv.innerHTML = response;
            const plainText = tempDiv.innerText;
            navigator.clipboard.writeText(plainText).then(() => {
                alert("History response copied to clipboard!");
            }).catch(err => {
                console.error("Failed to copy history response:", err);
            });
        });
    });

    document.querySelectorAll(".delete-btn").forEach(button => {
        button.addEventListener("click", function () {
            const index = this.getAttribute("data-index");
            const history = chats[currentChat].history || [];
            history.splice(index, 1);  // Remove the entry at the specified index
            chats[currentChat].history = history;
            localStorage.setItem("chats", JSON.stringify(chats));
            displayHistory();  // Refresh the history display
        });
    });

    // Reapply Prism.js highlighting for history responses
    Prism.highlightAll();
}

// Initialize the chat dropdown and display history on page load
updateChatDropdown();
displayHistory();