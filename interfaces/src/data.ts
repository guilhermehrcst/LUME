import gcc from '../../docs/experiments/e2-results/gcc_main/derived/cells.csv?raw';
import clang from '../../docs/experiments/e2-results/clang_main/derived/cells.csv?raw';
import memory from '../../experiments/002-columnar-encodings/results/gcc_rows1000000_seed42_run1.txt?raw';
import {parseCells,parseFootprint} from './evidence';
export const data = (() => {
  try {
    const cells = {gcc:parseCells(gcc),clang:parseCells(clang)};
    if(cells.gcc.length!==324 || cells.clang.length!==324) throw new Error('Matriz E2 incompleta');
    return {cells,footprints:parseFootprint(memory),error:null};
  } catch (e) {return {cells:{gcc:[],clang:[]},footprints:[],error:e instanceof Error?e.message:'Falha na validação'};}
})();
