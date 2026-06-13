require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

class GeminiKeyManager {
  constructor() {
    const keysEnv = process.env.GEMINI_API_KEYS || '';
    this.keys = keysEnv.split(',').map(k => k.trim()).filter(Boolean);
    this.primaryModel = process.env.GEMINI_PRIMARY_MODEL || 'gemini-2.5-flash';
    this.fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.0-flash';
    this.currentIndex = 0;
    this.usageCount = {};
    this.keys.forEach(k => { this.usageCount[k] = 0; });
  }

  getCurrentKey() {
    return this.keys[this.currentIndex] || null;
  }

  getCurrentModel() {
    return this.primaryModel;
  }

  rotateKey() {
    this.currentIndex = (this.currentIndex + 1) % this.keys.length;
    return this.getCurrentKey();
  }

  markSuccess(key) {
    if (this.usageCount[key] !== undefined) {
      this.usageCount[key]++;
    }
  }

  markFailure(key) {
    const idx = this.keys.indexOf(key);
    if (idx >= 0 && idx === this.currentIndex) {
      this.rotateKey();
    }
  }

  getEndpoint() {
    const key = this.getCurrentKey();
    const model = this.getCurrentModel();
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      key,
      model
    };
  }

  getFallbackEndpoint() {
    const key = this.getCurrentKey();
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${this.fallbackModel}:generateContent?key=${key}`,
      key,
      model: this.fallbackModel
    };
  }

  hasKeys() {
    return this.keys.length > 0;
  }

  getKeyCount() {
    return this.keys.length;
  }
}

module.exports = new GeminiKeyManager();
