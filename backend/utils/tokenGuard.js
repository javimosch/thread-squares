const DEFAULT_MAX_INPUT_TOKENS = 10000;

const getMaxInputTokens = () => {
  const value = parseInt(process.env.BOT_COMPLETION_MAX_INPUT_TOKENS, 10);
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_MAX_INPUT_TOKENS;
  return value;
};

// Very rough approximation: ~4 characters per token on average
const estimateTokens = (text) => {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
};

/**
 * Truncate a dynamic block (e.g. messages context) so that
 * baseText + dynamicText stays under maxTokens (approximate).
 *
 * @param {string} baseText - relatively stable, shorter part of the prompt
 * @param {string[]} messageLines - individual message lines (oldest -> newest)
 * @param {number} maxTokens
 * @param {string} header - header text that prefixes the dynamic part (e.g. "Recent messages:\n")
 * @returns {{ prompt: string, truncated: boolean }}
 */
const buildCappedPromptFromLines = (baseText, messageLines, maxTokens, header = '') => {
  const safeMaxTokens = maxTokens || getMaxInputTokens();

  const baseWithHeader = `${baseText}${header}`;
  const baseTokens = estimateTokens(baseWithHeader);

  if (baseTokens >= safeMaxTokens) {
    const note = '\n[Note: Conversation history omitted to fit token budget.]';
    return {
      prompt: baseWithHeader + note,
      truncated: true
    };
  }

  const remainingBudget = safeMaxTokens - baseTokens;

  // Start from newest messages and work backwards to keep recent context
  const reversed = [...(messageLines || [])].reverse();
  const kept = [];

  for (const line of reversed) {
    const candidateMessages = [line, ...kept].reverse().join('\n');
    const candidateText = baseWithHeader + candidateMessages;
    const tokens = estimateTokens(candidateText);

    if (tokens > safeMaxTokens) {
      break;
    }

    kept.unshift(line);
  }

  let messagesBlock = kept.join('\n');
  let truncated = kept.length < (messageLines || []).length;

  if (!messagesBlock) {
    messagesBlock = '[No recent messages included due to token budget.]';
    truncated = true;
  } else if (truncated) {
    messagesBlock += '\n[Note: Older messages were omitted to fit token budget.]';
  }

  const prompt = baseWithHeader + messagesBlock;

  return { prompt, truncated };
};

module.exports = {
  getMaxInputTokens,
  estimateTokens,
  buildCappedPromptFromLines
};
