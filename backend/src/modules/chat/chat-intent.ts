export type SocialIntent = 'greeting' | 'wellbeing' | 'identity' | 'capabilities' | 'thanks' | 'farewell' | 'offTopic';

export function usesHindi(message: string): boolean {
  return /\p{Script=Devanagari}/u.test(message) ||
    /\b(?:aap|ap|aapka|aapki|aapke|tum|tumhara|kya|kaise|kitna|kitne|kitni|batao|bataiye|chahiye|shukriya|namaste|hain|karo|karna|mein|ke baare)\b/i.test(message);
}

const MODEL_LABEL = /^(?:an?\s+)?(?:ai(?:\s+(?:assistant|bot|model|chatbot))?|artificial intelligence|chatbot|bot|robot|gemini(?:\s+[\w.-]+)?|chatgpt|gpt(?:-[\w.-]+)?|claude|llm)$/i;

function asksAssistantIdentity(text: string): boolean {
  const english = text.match(/^(?:are you powered by|are you based on|do you use|are you)\s+(.+?)(?:\s+or\s+(?:a\s+)?human)?$/);
  if (english && MODEL_LABEL.test(english[1])) return true;
  if (/^(?:what|which) (?:ai |language )?model (?:are you|do you (?:use|run on)|powers you)$/.test(text)) return true;

  const hinglish = text.match(/^(?:kya\s+)?(?:aap|ap|tum|tu)\s+(.+?)\s+(?:ho|hai|hain)(?:\s+kya)?$/);
  if (hinglish && MODEL_LABEL.test(hinglish[1])) return true;
  return /^(?:क्या\s+)?(?:आप|तुम)\s+(?:ai|एआई|ए\.आई\.?|रोबोट|चैटबॉट|जेमिनी|gemini)(?:\s+(?:असिस्टेंट|बॉट))?\s+(?:हैं|हो|है)(?:\s+क्या)?$/i.test(text);
}

export function socialIntent(message: string): SocialIntent | undefined {
  const text = message.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
    .replace(/^(?:hi|hello|hey|namaste|bhai)(?:[!,.]+\s*|\s+)(?=\S)/, '')
    .replace(/[!?.,।]+$/, '').trim();

  if (/^(?:hi|hii+|hello|hey|namaste|good (?:morning|afternoon|evening)|नमस्ते)$/.test(text)) return 'greeting';
  if (/^(?:how (?:are you(?: doing)?(?: today)?|are things|is it going)|how's it going|how do you do|what's up|kaise ho|(?:aap|tum) kaise (?:ho|hain)|आप कैसे हैं|कैसे हो)$/.test(text)) return 'wellbeing';
  if (asksAssistantIdentity(text)) return 'identity';
  if (/^(?:who (?:are|r) (?:you|u)|who am i talking to|(?:what is|what's) your name|are you (?:a bot|an ai|human|a human)|(?:aap|tum|ap) (?:kaun|kon) (?:ho|hain)|आप कौन हैं|तुम कौन हो)$/.test(text)) return 'identity';
  if (/^(?:what can you (?:do|help me with)|how can you help(?: me)?|what do you help with|(?:aap|tum) kya kar sakte (?:ho|hain)|आप क्या कर सकते हैं)$/.test(text)) return 'capabilities';
  if (/^(?:(?:ok(?:ay)?[, ]+)?(?:thanks(?: a lot)?|thank you(?: so much)?|thx|cheers|shukriya|dhanyavaad|धन्यवाद|शुक्रिया)(?: for (?:your help|helping me))?)$/.test(text)) return 'thanks';
  if (/^(?:(?:ok(?:ay)?[, ]+)?(?:bye(?: bye)?|goodbye|see you(?: later)?|take care|alvida|अलविदा))$/.test(text)) return 'farewell';
  if (/^(?:tell me (?:a joke|a bedtime story)|what(?: is|'s) the weather(?: today| tomorrow| like)?)$/.test(text)) return 'offTopic';
}

export function socialReply(intent: SocialIntent, name: string, offerings: string[], message: string): string {
  if (/\p{Script=Devanagari}/u.test(message)) {
    const hindi: Record<SocialIntent, string> = {
      greeting: "नमस्ते! {name} में आपका स्वागत है। मैं आपकी कैसे मदद कर सकता हूँ?".replace('{name}', () => name),
      wellbeing: "मैं ठीक हूँ, धन्यवाद! मैं {name} का वर्चुअल असिस्टेंट हूँ। बताइए, आप क्या जानना चाहते हैं?".replace('{name}', () => name),
      identity: "मैं {name} का AI असिस्टेंट हूँ। आप मुझसे इस वेबसाइट के बारे में सवाल पूछ सकते हैं।".replace('{name}', () => name),
      capabilities: "मैं आपको {name} की वेबसाइट पर प्रकाशित सेवाएँ, उत्पाद और संपर्क जानकारी ढूँढने में मदद कर सकता हूँ।".replace('{name}', () => name),
      thanks: "मदद करके खुशी हुई!".replace('{name}', () => name),
      farewell: "फिर मिलेंगे! आपका दिन अच्छा रहे।".replace('{name}', () => name),
      offTopic: "मैं {name} की वेबसाइट से जुड़े सवालों में मदद कर सकता हूँ। आप क्या जानना चाहते हैं?".replace('{name}', () => name),
    };
    return hindi[intent];
  }
  if (usesHindi(message) || /\b(?:shukriya|dhanyavaad|alvida)\b/i.test(message)) {
    const example = offerings.length ? ' Jaise ' + offerings.slice(0, 3).join(', ') + '.' : '';
    const hindi: Record<SocialIntent, string> = {
      greeting: 'Namaste! ' + name + ' mein aapka swagat hai. Main aapki kaise madad kar sakta hoon?',
      wellbeing: 'Main theek hoon, shukriya! Main ' + name + ' ka virtual assistant hoon. Bataiye, kya jaanna hai?',
      identity: 'Main ' + name + ' ka AI assistant hoon. Aap mujhse is website ke baare mein sawaal pooch sakte hain.' + example,
      capabilities: 'Main ' + name + ' ki website par available services, products aur contact details dhoondhne mein madad kar sakta hoon.' + example,
      thanks: 'Khushi hui madad karke!',
      farewell: 'Phir milenge! Aapka din achha rahe.',
      offTopic: 'Main ' + name + ' ki website se jude sawaalon mein madad kar sakta hoon. Aap kya jaanna chahenge?',
    };
    return hindi[intent];
  }
  const examples = offerings.length ? ' I can help with ' + offerings.slice(0, 3).join(', ') + '.' : '';
  switch (intent) {
    case 'greeting': return `Hello! Welcome to ${name}. How can I help you today?`;
    case 'wellbeing': return `I'm doing well, thanks for asking! I'm the virtual assistant for ${name}. How can I help?`;
    case 'identity': return `I'm the AI assistant for ${name}. I can answer questions about this website and help you find relevant information.` + examples;
    case 'capabilities': return `I can help you find information about ${name}, including any services, products, contact details, or booking information published on this website.` + examples;
    case 'thanks': return "You're welcome! Happy to help.";
    case 'farewell': return 'Goodbye! Have a great day.';
    case 'offTopic': return `I can help with questions about ${name} and this website. What would you like to know?`;
  }
}
