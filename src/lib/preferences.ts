export function getStoredValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.warn(`Could not read Pixora preference "${key}".`, error);
    return null;
  }
}

export function storeValue(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Could not save Pixora preference "${key}".`, error);
  }
}

export function removeStoredValue(key: string) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.warn(`Could not remove Pixora preference "${key}".`, error);
  }
}