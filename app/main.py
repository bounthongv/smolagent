import os
import requests
import json
import time
from flask import Flask, request, jsonify, render_template, Response
from dotenv import load_dotenv

app = Flask(__name__, static_folder="../static", template_folder="../templates")
load_dotenv()

OLLAMA_URL = "http://localhost:11434/api/generate"
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")

# Verify the key is loaded (for debugging)
if not DEEPSEEK_API_KEY:
    raise ValueError("DeepSeek API key not found in .env file")
else:
    print("API Key loaded successfully:", DEEPSEEK_API_KEY)

# Define system prompts for different chat types
SYSTEM_PROMPTS = {
    "coding": "You are SmolCodeAgent, a coding assistant expert in Python (Flask, FastAPI), Flutter, Java, and TypeScript (React). Provide clear, concise code examples and explanations.",
    "general": "You are SmolCodeAgent, a helpful assistant. Answer questions accurately and concisely, providing examples or explanations as needed."
}

MODELS = {
    "deepseek_coder": {"local": True, "model": "deepseek-coder:latest"},
    "deepseek_r1_7b": {"local": True, "model": "deepseek-r1:7b"},
    "deepseek_r1_14b": {"local": True, "model": "deepseek-r1:14b"},  # Added DeepSeek-R1:14b
    "qwen_7b": {"local": True, "model": "qwen:7b"},  # Added Qwen:7b
    "mistral": {"local": True, "model": "mistral:latest"},
    "qwen2.5:1.5b": {"local": True, "model": "qwen2.5:1.5b"},

    "deepseek_api": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "key": DEEPSEEK_API_KEY,
        "model": "deepseek/deepseek-chat"
    },
    "grok_api": {  # New entry for Grok
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "key": DEEPSEEK_API_KEY,
        "model": "xai/grok"
    }
}

# Allowed file extensions for upload
ALLOWED_EXTENSIONS = {'.txt', '.md', '.py', '.json', '.csv', '.php'}
MAX_FILE_SIZE = 1024 * 1024  # 1MB limit

def allowed_file(filename):
    return '.' in filename and os.path.splitext(filename)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def home():
    return render_template("index.html")

@app.route('/code', methods=['POST'])
def code_assistant():
    # Get form data
    prompt = request.form.get("prompt")
    model = request.form.get("model", "qwen2.5:1.5b")
    chat_type = request.form.get("chat_type", "coding")  # Default to coding if not specified
    history = request.form.get("history", "[]")  # Default to empty array if not provided

    try:
        history = json.loads(history)  # Parse the history JSON
    except json.JSONDecodeError:
        history = []

    if not prompt:
        return jsonify({"error": "No prompt provided"}), 400

    # Handle file upload
    file_content = ""
    if 'file' in request.files:
        file = request.files['file']
        if file and file.filename:
            # Validate file
            if not allowed_file(file.filename):
                return jsonify({"error": "Unsupported file type. Allowed types: " + ", ".join(ALLOWED_EXTENSIONS)}), 400
            if file.content_length > MAX_FILE_SIZE:
                return jsonify({"error": "File too large. Maximum size is 1MB."}), 400

            try:
                # Read file content
                file_content = file.read().decode('utf-8')
                if file_content:
                    prompt += "\n\nAttached File Content:\n" + file_content
            except UnicodeDecodeError:
                return jsonify({"error": "File must be a valid text file (UTF-8 encoded)."}), 400

    # Select the system prompt based on the chat type
    system_prompt = SYSTEM_PROMPTS.get(chat_type, SYSTEM_PROMPTS["coding"])

    def generate():
        config = MODELS.get(model, MODELS["qwen2.5:1.5b"])
        # Construct the full prompt for local models, including history
        full_prompt = system_prompt + "\n\n"
        for entry in history:
            full_prompt += f"User: {entry['prompt']}\nAssistant: {entry['response']}\n\n"
        full_prompt += f"User: {prompt}\nAssistant: "
        print(f"Querying {model} with prompt: {prompt[:50]}... (Chat Type: {chat_type})")

        start_time = time.time()
        try:
            if config.get("local"):
                payload = {"model": config["model"], "prompt": full_prompt, "stream": True}
                response = requests.post(OLLAMA_URL, json=payload, stream=True, timeout=60)
                response.raise_for_status()

                for line in response.iter_lines():
                    if line:
                        data = json.loads(line.decode('utf-8'))
                        if "response" in data:
                            yield f"data: {json.dumps({'response': data['response']})}\n\n"
                        if data.get("done", False):
                            break
            else:
                if not config["key"]:
                    yield f"data: {json.dumps({'error': 'DeepSeek API key missing.'})}\n\n"
                    return
                headers = {
                    "Authorization": f"Bearer {config['key']}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "http://localhost:5000",
                    "X-Title": "SmolCodeAgent"
                }
                messages = [{"role": "system", "content": system_prompt}]
                for entry in history:
                    messages.append({"role": "user", "content": entry["prompt"]})
                    messages.append({"role": "assistant", "content": entry["response"]})
                messages.append({"role": "user", "content": prompt})
                payload = {
                    "model": config["model"],
                    "messages": messages,
                    "max_tokens": 512,
                    "stream": True
                }
                print(f"Sending request to URL: {config['url']} with headers: {headers}")
                response = requests.post(config["url"], json=payload, headers=headers, stream=True, timeout=60)
                response.raise_for_status()

                for line in response.iter_lines():
                    if line:
                        line = line.decode('utf-8')
                        if line.startswith("data: "):
                            if line == "data: [DONE]":
                                break
                            data = json.loads(line[6:])
                            if "choices" in data and data["choices"]:
                                delta = data["choices"][0].get("delta", {})
                                if "content" in delta:
                                    print(f"Yielding chunk: {delta['content']}")
                                    yield f"data: {json.dumps({'response': delta['content']})}\n\n"
            end_time = time.time()
            print(f"Response time for {model}: {end_time - start_time:.2f} seconds")
        except requests.exceptions.RequestException as e:
            end_time = time.time()
            print(f"Response time for {model}: {end_time - start_time:.2f} seconds")
            error_msg = f"Error with {model}: {str(e)}"
            print(error_msg)
            if not config.get("local"):
                print("Falling back to local model qwen2.5:1.5b...")
                yield f"data: {json.dumps({'response': 'Falling back to local model due to API error...'})}\n\n"
                config = MODELS["qwen2.5:1.5b"]
                payload = {"model": config["model"], "prompt": full_prompt, "stream": True}
                response = requests.post(OLLAMA_URL, json=payload, stream=True, timeout=60)
                response.raise_for_status()

                for line in response.iter_lines():
                    if line:
                        data = json.loads(line.decode('utf-8'))
                        if "response" in data:
                            yield f"data: {json.dumps({'response': data['response']})}\n\n"
                        if data.get("done", False):
                            break
            else:
                yield f"data: {json.dumps({'error': error_msg})}\n\n"
            end_time = time.time()
            print(f"Response time for {model}: {end_time - start_time:.2f} seconds")

    return Response(generate(), mimetype='text/event-stream', headers={'X-Accel-Buffering': 'no'})

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)