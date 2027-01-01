import { stored } from '../device/stored';

/** The name you usually go by, so as not to type it in every group. Stored on the phone. */
const KEY = 'my-name';

export const getMyName = () => stored.get(KEY);
export const setMyName = (name: string) => stored.set(KEY, name.trim());
