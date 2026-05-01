const MIN = 10000000000n;
const MAX = 99999999999n;

export const generateOrderNumber = (): string => {
  const range = MAX - MIN + 1n;
  const rand = BigInt(Math.floor(Math.random() * Number(range)));
  return (MIN + rand).toString();
};
