const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { defineSecret } = require("firebase-functions/params");

admin.initializeApp();

const REGION = "us-central1";
const MAX_READING_CHARS = 2000;
const geminiKey = defineSecret("GEMINI_API_KEY");
const GEMINI_MODEL = "gemini-2.0-flash-lite";

const readRuntimeConfigKey = () => {
  try {
    return functions.config().gemini?.key || "";
  } catch (error) {
    functions.logger.debug("functions.config() lookup failed", error);
    return "";
  }
};

const readSecretKey = () => {
  try {
    return geminiKey.value();
  } catch (error) {
    functions.logger.warn("GEMINI_API_KEY secret unavailable", error);
    return "";
  }
};

const resolveGeminiApiKey = () => {
  const fromSecret = readSecretKey();
  const fromEnv = process.env.GEMINI_API_KEY || "";
  const fromConfig = readRuntimeConfigKey();
  const apiKey = fromSecret || fromEnv || fromConfig;
  if (!apiKey) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Gemini API key is not configured. Set the GEMINI_API_KEY secret or runtime config value."
    );
  }
  return apiKey;
};

const getGeminiClient = () => {
  const apiKey = resolveGeminiApiKey();
  return new GoogleGenerativeAI(apiKey);
};

const sanitize = (value, limit = Infinity) => {
  if (typeof value !== "string") {
    return "";
  }
  const trimmed = value.trim();
  return trimmed.slice(0, limit);
};

exports.generateReflection = functions
  .region(REGION)
  .runWith({ secrets: [geminiKey] })
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "You must be logged in.");
    }

    const dayId = sanitize(data?.dayId, 32);
    const title = sanitize(data?.title, 120) || "Daily Lesson";
    const focus = sanitize(data?.focus, 800);
    const practicum = sanitize(data?.practicum, 800);
    const audit = sanitize(data?.audit, 800);
    const reading = sanitize(data?.reading, MAX_READING_CHARS);

    if (!dayId) {
      throw new functions.https.HttpsError("invalid-argument", "Missing lesson identifier.");
    }

    if (!reading) {
      throw new functions.https.HttpsError("invalid-argument", "Reading excerpt is required.");
    }

    if (!focus && !practicum && !audit) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Add at least one Daily Focus, Practicum, or Audit entry before requesting AI-Chemical reflection."
      );
    }

    const prompt = `
You are the AI-Chemical Reflection engine for the Digital Alchemy curriculum.
Summarize the learner's progress using the tone of a strategic mentor: concise, precise, and rooted in the source material.

Lesson: ${title} (${dayId})
Reading excerpt:
${reading}

Learner notes:
- Daily Focus: ${focus || "Not provided"}
- Daily Practicum: ${practicum || "Not provided"}
- Audit Question: ${audit || "Not provided"}

Provide:
1. A distilled insight referencing the reading.
2. A synthesis that links the learner's notes to that insight.
3. A single actionable challenge for the next 24 hours.

Limit to 180 words.
`;

    let reflection = "";
    try {
      const genAI = getGeminiClient();
      const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      reflection = sanitize(result.response.text(), 2000);
    } catch (error) {
      functions.logger.error("Gemini generation failed", error);
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      const userMessage =
        typeof error?.message === "string" && error.message.trim()
          ? `Gemini error: ${error.message}`
          : "Gemini could not craft the reflection. Please try again.";
      throw new functions.https.HttpsError("internal", userMessage);
    }

    if (!reflection) {
      throw new functions.https.HttpsError(
        "internal",
        "No reflection was returned from Gemini. Please try again."
      );
    }

    try {
      await admin
        .firestore()
        .collection("users")
        .doc(context.auth.uid)
        .collection("responses")
        .doc(dayId)
        .set(
          {
            aiReflection: reflection,
            aiReflectionGeneratedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
    } catch (error) {
      functions.logger.error("Failed to store AI reflection", error);
      throw new functions.https.HttpsError(
        "internal",
        "Reflection generated but saving failed. Try again in a moment."
      );
    }

    return { reflection };
  });
