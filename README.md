# NexusCV — AI Resume Analyzer

## ⚡ STEP-BY-STEP SETUP

### STEP 1 — Get a FREE Gemini API Key
1. Go to: https://aistudio.google.com/app/apikey
2. Sign in with Google → Click "Create API Key"
3. Copy the key (starts with AIza...)

---

### STEP 2 — Put your project files in order
Your folder should look like this:
```
nexuscv/
├── api/
│   └── analyze.js        ← Gemini API serverless function
├── public/
│   └── index.html
├── src/
│   ├── index.js
│   ├── index.css
│   └── NexusCV.jsx
├── .env                  ← your secret key goes here
├── .gitignore
├── package.json
└── vercel.json
```

---

### STEP 3 — Add your API key to .env
Open the `.env` file and replace the placeholder:
```
GEMINI_API_KEY=AIzaSy.....your_actual_key_here
```

---

### STEP 4 — Install and run locally
Open terminal in the `nexuscv` folder and run:
```bash
npm install
npm start
```
App opens at http://localhost:3000

---

### STEP 5 — Deploy to Vercel (FREE)

**Option A — Vercel CLI (easiest)**
```bash
npm install -g vercel
vercel
```
Follow the prompts. When asked "Link to existing project?" → No → give it a name.

**Option B — Vercel Website**
1. Push your code to GitHub (see below)
2. Go to https://vercel.com → Sign in → "Add New Project"
3. Import your GitHub repo
4. Click Deploy

---

### STEP 6 — Add API Key to Vercel (IMPORTANT!)
The `.env` file is NOT uploaded to Vercel. You must add it manually:

1. Go to your project on vercel.com
2. Settings → Environment Variables
3. Add:
   - Name: `GEMINI_API_KEY`
   - Value: `AIzaSy...your_key`
   - Environment: Production, Preview, Development (check all)
4. Click Save → then go to Deployments → Redeploy

---

### STEP 7 — Push to GitHub (for Vercel Option B)
```bash
cd nexuscv
git init
git add .
git commit -m "Initial commit"
# Create a repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/nexuscv.git
git push -u origin main
```

---

## ⚠️ TIPS

- **Resume file format**: Use `.txt` files for best results.
  If you have a PDF, open it, select all text (Ctrl+A), copy, paste into Notepad, save as `.txt`
  
- **API not working?**: Check Vercel → Functions logs for errors

- **CORS error locally?**: The app calls `/api/analyze` which only works on Vercel.
  For local testing, the API needs to run locally too. See below.

---

## LOCAL TESTING with API

Install a tiny local server for the API:
```bash
npm install -g vercel
vercel dev
```
This runs both React and the API locally on http://localhost:3000
