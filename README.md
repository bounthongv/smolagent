# SmolCodeAgent
A coding assistant using local Ollama and DeepSeek API.

## Setup
1. **Install Ollama**: Already installed at `C:\Users\Windows 10\AppData\Local\Programs\Ollama`.
2. **Add Ollama to PATH**: Edit system environment variables, add the above path to `Path`.
3. **Install Dependencies**: `pip install -r requirements.txt`
4. **Set Up API Key**: Add `DEEPSEEK_API_KEY` to `.env` (optional, from platform.deepseek.com).
5. **Run Ollama**: `ollama run deepseek-coder:latest` (or `deepseek-r1:7b`, `mistral:latest`).
6. **Run the App**: `python app/main.py`
7. **Access**: Open `http://localhost:5000`.

## Models
- **DeepSeek-Coder (Local)**: 776 MB, fast, coding-focused.
- **DeepSeek-R1 7B (Local)**: 4.7 GB, general-purpose.
- **Mistral (Local)**: 4.1 GB, general-purpose.
- **DeepSeek API (V3)**: Free tier, coding + natural language (requires API key).

## Notes
- Excluded `deepseek-r1:14b` (9 GB) due to slow performance on notebook.
- Plan to move to Ubuntu server for potential hardware upgrade.