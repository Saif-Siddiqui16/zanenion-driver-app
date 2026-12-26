const formatTime = () => new Date().toISOString().split('T')[1].slice(0, 12);

export const logInfo = (tag, message, data = null) => {
  if (data !== null) {
    console.log(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`, data);
  } else {
    console.log(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`);
  }
};

export const logWarn = (tag, message, data = null) => {
  if (data !== null) {
    console.warn(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`, data);
  } else {
    console.warn(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`);
  }
};

export const logError = (tag, message, error = null) => {
  if (error !== null) {
    console.error(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`, error);
  } else {
    console.error(`[ZANEZION_DRIVER][${formatTime()}][${tag}] ${message}`);
  }
};
