const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in the local time zone
export const blankMatch = () => ({ date: today(), a: "", b: "", result: null, heroA: "", heroB: "", posA: "", map: "", hp: "", loserHp: "" });
