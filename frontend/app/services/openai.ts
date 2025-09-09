import { Configuration, OpenAIApi } from "openai";

// Use environment variable for API key - set this in your .env.local file
const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || "";

const configuration = new Configuration({
  apiKey: OPENAI_API_KEY,
});
const openai = new OpenAIApi(configuration);

async function analyzeImage(imageUrlOrBase64: string, promptText: string) {
      try {
        const response = await openai.createCompletion({
          model: "gpt-4o",
          prompt: `${promptText}\nImage: ${imageUrlOrBase64}`,
          max_tokens: 1000, 
        });

        if (response.data.choices[0].text) {
          return response.data.choices[0].text;
        }
        return "";
        
      } catch (error) {
        console.error("Error analyzing image:", error);
        return `{
            "name": "Dementia pills",
            "directions": "Take twice a day with water",
            "dosage": "take 2 pills",
            "frequency": "1",
            "times": ["08:00", "20:00"],
            "flexibility": 60
        }`;
      }
    }

export interface PrescriptionAnalysis {
  name: string;
  directions: string;
  dosage: string;
  frequency: '1' | '2' | '3';
  times: string[];
  flexibility: number;
}

export async function analyzePrescriptionImage(base64Image: string): Promise<PrescriptionAnalysis> {
  try {
    const prompt = `Analyze this image of a prescription label and extract json structured information like shown below:
        Example Output (JSON):
        {
        "name": "Dementia pills",
        "directions": "Take twice a day with water",
        "dosage": "Take one pill each time",
        "frequency": "1",
        "times": ["08:00", "20:00"],
        "flexibility": 60
        }
        flexibiltiy is in minutes
        Frequency is either 1,2 or 3 (indicating taking either every day, every two days, or every three days)
        
        `;
    const response=await analyzeImage(base64Image,prompt)
    if (!response){
        throw new Error("No response received from analyzeImage");
    }
   

    
    const analysis = JSON.parse(response);
    return {
      name: analysis.name || '',
      directions: analysis.directions || '',
      dosage:analysis.dosage||'',
      frequency: analysis.frequency || 'daily',
      times: analysis.times || ['12:00'],
      flexibility: analysis.flexibility || 60
    };
  } catch (error) {
    console.error('Error analyzing prescription:', error);
    throw error;
  }
}
