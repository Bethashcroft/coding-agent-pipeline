export type Budget = {
  covers: (dollars: number) => boolean;
  spend: (dollars: number) => void;
  spentInDollars: () => number;
};

const scale = 100_000_000;

function units(dollars: number): number {
  return Math.round(dollars * scale);
}

export function createBudget(capInDollars: number, within?: Budget): Budget {
  const cap = units(capInDollars);
  let spent = 0;

  return {
    covers: (dollars) => spent + units(dollars) <= cap && (within?.covers(dollars) ?? true),
    spend: (dollars) => {
      spent += units(dollars);
      within?.spend(dollars);
    },
    spentInDollars: () => spent / scale,
  };
}
