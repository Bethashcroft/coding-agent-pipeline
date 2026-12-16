export type Budget = {
  covers: (dollars: number) => boolean;
  spend: (dollars: number) => void;
  spentInDollars: () => number;
};

export function createBudget(capInDollars: number): Budget {
  let spent = 0;

  return {
    covers: (dollars) => spent + dollars <= capInDollars,
    spend: (dollars) => {
      spent += dollars;
    },
    spentInDollars: () => spent,
  };
}
