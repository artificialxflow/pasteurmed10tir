export function rialToToman(amountRial: number): number {
  return Math.round(Number(amountRial) / 10);
}

export function tomanToRial(amountToman: number): number {
  return Math.round(Number(amountToman) * 10);
}