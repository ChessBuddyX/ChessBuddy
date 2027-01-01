export function downloadPgn(pgn: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pgn], { type: "application/x-chess-pgn" }));
  link.download = "chessbuddy.pgn";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
