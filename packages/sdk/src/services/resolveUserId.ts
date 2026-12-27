import { uuidv7 } from "uuidv7";
import { ANONYMOUS_CUSTOMER_ID, CUSTOMER_ID } from "../constants/user";

export const resolveUserId = (userId?: string): string => {
  if (userId !== undefined) {
    localStorage.setItem(CUSTOMER_ID, userId);

    return userId;
  }

  const existingAnonymousUserId = localStorage.getItem(ANONYMOUS_CUSTOMER_ID);
  if (existingAnonymousUserId !== null) {
    return existingAnonymousUserId;
  }

  const newUserId = uuidv7();
  localStorage.setItem(ANONYMOUS_CUSTOMER_ID, newUserId);

  return newUserId;
};
