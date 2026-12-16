import contract from '../../../packages/ds-contracts/components/Button/Button.contract.json' with { type: 'json' };
export const variants = contract.variants;
export function checkButton(l) {
  for (const key of ['variant', 'size'])
    if (!variants[key].includes(l[key])) throw Error('Unsupported Button ' + key);
}
