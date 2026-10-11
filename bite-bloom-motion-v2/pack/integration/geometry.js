export function cellPosition(board, row, col, rows=5, columns=5) {
  if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=rows||col>=columns)
    throw new RangeError(`Cell outside ${rows}×${columns}: ${row},${col}`);
  const inner=board.size*(1-2*board.inset), step=inner/columns;
  return {x:board.x+board.size*board.inset+(col+.5)*step,
    y:board.y+board.size*board.inset+(row+.5)*inner/rows,size:Math.min(step,inner/rows)};
}
export function chargeStates(count) {
  if(!Number.isInteger(count)||count<0||count>4) throw new RangeError('Charge must be 0..4');
  return Array.from({length:4},(_,i)=>i<count?'bud-open':'bud-closed');
}
export function validateCells(cells) {
  const seen=new Set();
  return cells.map(c=>{cellPosition({x:0,y:0,size:500,inset:0},c.row,c.col);
    const id=`${c.row}:${c.col}`;if(seen.has(id))throw new Error('Duplicate cell '+id);seen.add(id);return {...c};});
}
export function contain(width,height,layout) {
  const scale=Math.min(width/layout.width,height/layout.height);
  return {scale,x:(width-layout.width*scale)/2,y:(height-layout.height*scale)/2};
}
export function amountText(value) {
  // Preserve the authoritative display value. Do not round/calculate payouts here.
  if(typeof value!=='string'&&typeof value!=='number')throw new TypeError('Display amount required');
  if(typeof value==='number'&&!Number.isFinite(value))throw new RangeError('Finite amount required');
  return String(value);
}
export function validateOutcome(outcome, symbolIds) {
  if(!outcome||!Array.isArray(outcome.board)||outcome.board.length!==5||
     outcome.board.some(row=>!Array.isArray(row)||row.length!==5||row.some(s=>!symbolIds.includes(s))))
    throw new Error('A supplied 5×5 board of valid visual IDs is required');
  chargeStates(outcome.charge??0);
  validateCells(outcome.targets??[]);
  amountText(outcome.amount??'0.00');
  if(outcome.finalBoard)validateOutcome({...outcome,board:outcome.finalBoard,finalBoard:undefined},symbolIds);
  for(const m of outcome.moves??[]) {validateCells([m.to]);if(m.from?.row>=0)validateCells([m.from]);
    if(!symbolIds.includes(m.symbol))throw new Error('Invalid moved symbol');
    if(!m.from||!Number.isInteger(m.from.row)||!Number.isInteger(m.from.col)||m.from.col<0||m.from.col>4||m.from.row>4||m.from.row< -5)
      throw new Error('Invalid move origin');}
  return outcome;
}
