# Environment Setup Instructions

## Setting up the OpenAI API Key

1. Copy the `.env.local` file in the frontend directory
2. Replace `your_openai_api_key_here` with your actual OpenAI API key
3. The format should be:
   ```
   EXPO_PUBLIC_OPENAI_API_KEY=sk-proj-your-actual-key-here
   ```

## Important Security Note

- Never commit API keys to version control
- The `.env.local` file is already ignored by git
- Each developer/deployment should have their own `.env.local` file

## For Production Deployment

Set the environment variable `EXPO_PUBLIC_OPENAI_API_KEY` in your deployment platform (Vercel, Netlify, etc.)
