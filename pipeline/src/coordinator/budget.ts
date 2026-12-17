export type Budget = {
  covers: (dollars: number) => boolean;
  spend: (dollars: number) => void;
  spentInDollars: () => number;
};

export function createBudget(capInDollars: number, within?: Budget): Budget {
  let spent = 0;

  return {
    covers: (dollars) => spent + dollars <= capInDollars && (within?.covers(dollars) ?? true),
    spend: (dollars) => {
      spent += dollars;
      within?.spend(dollars);
    },
    spentInDollars: () => spent,
  };
}
