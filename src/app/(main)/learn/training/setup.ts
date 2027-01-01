import { Chess } from "chess.js";
import type { Exercise } from "@/lib/learn";
import { positionKey } from "@/lib/trainingCatalog";

// Standalone diagrams have no preceding variation. Use the source puzzle
// move where available and an illustrative legal move for composed studies.
// The learner always plays from the original diagram, including its clocks.
const starts: Record<string, [fen: string, uci: string]> = {
  "loose-target-1": ["rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2", "d8d5"],
  "loose-target-5": ["rnbqkbnr/ppp2ppp/3p4/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4", "d1d4"],
  "aim-at-h7-1": ["r1bq1rk1/ppp1pppp/2n5/3p4/3P4/2PB4/PP3PPP/R1BQ1RK1 b - - 0 1", "e7e6"],
  "aim-at-h7-5": ["r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3", "g8f6"],
  "set-up-a-fork-1": ["r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", "b1c3"],
  "set-up-a-fork-5": ["r4rk1/p3ppbp/Pp1q1np1/3PpbB1/2B5/2N5/1PPQ1PPP/3RR1K1 w - - 4 18", "f2f3"], // Lichess 001wr
  "trap-the-bishop-1": ["r1bqkbnr/2p2ppp/p2p4/1p6/3nP3/1B6/PPP2PPP/RNBQK2R w KQkq - 0 8", "d1d4"],
  "trap-the-bishop-5": ["r1b1k1nr/ppp2pbp/3ppqp1/8/2BnP3/N2P2QP/PPP2PP1/R1B1K2R b KQkq - 4 9", "e6e5"], // Lichess 009FP
  "deflect-1": ["5k2/6pp/p5p1/1r2N3/1P5n/2P2P2/P4P1P/4R1K1 w - - 1 35", "a2a3"], // Lichess 033ej
  "deflect-5": ["1r2kr2/pp3p1p/2b1pn2/4N3/2P5/1N1B4/P3KP1P/6R1 b - - 4 21", "f6e4"], // Lichess 00Bp0
  "break-the-pin-1": ["r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/2N2N1P/PPPP1PP1/R1BQK2R b KQkq - 0 5", "g4h5"],
  "break-the-pin-5": ["r4k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R b KQ - 2 15", "a8b8"], // Lichess 003S3
  "open-mask-1": ["r3r1k1/1p3p1p/p1p3p1/8/6bP/Q3b3/PP2B1P1/R3K2R w KQ - 2 20", "g2g3"], // Lichess 009zS
  "open-mask-5": ["1r6/p2n1pkp/4p1p1/2Np4/1r6/1P1K1P1P/P3R1P1/2R5 b - - 5 36", "b8c8"], // Lichess 00f1Y
  "pawn-weakness-1": ["5rk1/pp2qpbp/4p1p1/8/4P2P/8/PPBQ1PP1/5RK1 b - - 0 1", "e6e5"],
  "pawn-weakness-5": ["r1bq1rk1/pp2ppbp/2np1np1/8/2BNP3/2N1BP2/PPPQ2PP/R3K2R b KQ - 4 9", "c8d7"],
  "battery-1": ["2bq1rk1/pp3ppp/8/8/8/8/PPBQ1PPP/5RK1 b - - 0 1", "d8e7"],
  "battery-5": ["r4rk1/pp3ppp/8/8/8/8/PP1R1PPP/4R1K1 b - - 0 1", "a8e8"],
  "overload-1": ["r5r1/p3kp1p/2q1p3/2p2p2/5Q2/6N1/PPP3PP/3R2K1 b - - 1 21", "a8d8"], // Lichess 01M7o
  "overload-5": ["r1q3k1/4bppp/pp2pn2/4B3/8/2N2Q2/PPPR1PPP/6K1 b - - 0 18", "f6d7"], // Lichess 0068B
  "clearance-1": ["3q1rk1/pp3ppp/8/8/4B3/8/PP3PPP/4R1K1 b - - 0 1", "d8e7"],
  "clearance-5": ["8/Q1p1r1kp/5pp1/3P3r/4P3/2N2bPq/PPP2R1P/5RK1 w - - 3 23", "a7e3"], // Lichess 00IUW
  "in-between-1": ["2rr2k1/p5p1/1p5p/2pP1p1P/2q5/P4QR1/5PP1/4R1K1 b - - 3 31", "c4d5"], // Lichess 00DII
  "in-between-5": ["1k1r1r2/pp4p1/6q1/2Qp4/5bP1/2P4p/PPN3NP/R4R1K w - - 0 30", "g2f4"], // Lichess 00QnO
  "pawn-storm-1": ["2rq1rk1/pp1bppbp/2np1np1/8/3NP3/1BN1BP2/PPPQ2PP/2KR3R b - - 8 11", "c6e5"],
  "pawn-storm-5": ["r1bq1rk1/pppnn1bp/3p4/3Pp1p1/2P1Pp2/2N2P2/PP1BB1PP/2RQNRK1 w - - 0 13", "e1d3"],
  "open-file-attack-1": ["2rq1rk1/1p1bppbp/p2p1np1/8/2BNP2P/P1N1BP2/1PPQ2P1/2KR3R b - - 0 14", "c8c4"],
  "open-file-attack-5": ["1k1r1r2/2p5/pp3p2/3qn1pp/B4n2/1RQ2N2/PP3B2/5R1K b - - 1 35", "g5g4"], // Lichess 01e0v
  "rook-lift-1": ["5rk1/ppq2ppp/2p1b3/7Q/8/2P4P/PPB2PP1/4R1K1 b - - 0 1", "h7h6"],
  "rook-lift-5": ["2b2rk1/p2q1ppp/1p6/7Q/8/3B4/1PP2PPP/R5K1 b - - 0 1", "h7h6"],
  "king-in-centre-1": ["r1bqkb1r/pp1n2pp/2n1p3/3pP1pQ/3P4/8/PPB2PPP/RNB1K2R b KQkq - 1 10", "g7g6"], // Lichess 0KLkD
  "king-in-centre-5": ["r3r3/p1pnq1p1/5b1p/3Pk2P/2p1pP1N/8/PP1Q4/2K3R1 b - f3 0 28", "e5d6"], // Lichess 1bTtR
  "fianchetto-1": ["2rq1rk1/pp1bppbp/3p1np1/4n3/3NP3/1BN1BP2/PPPQ2PP/1K1R3R b - - 0 12", "b7b5"],
  "fianchetto-5": ["2rq1rk1/pp1bppbp/2np1np1/8/3NP3/1BN1BP2/PPPQ2PP/2KR3R b - - 8 11", "c6a5"],
  "pawn-hook-1": ["2rq1rk1/1p1bppbp/p2p1np1/4n3/3NP2P/1BN1BP2/PPPQ2P1/1K1R3R b - - 0 13", "h7h5"],
  "pawn-hook-5": ["5rk1/pb2qppp/1p6/8/6PP/8/PPBQ1P2/5RK1 b - - 0 1", "h7h6"],
  "race-1": ["1r6/pp2kpp1/2n1p1n1/3p2PQ/5P2/2PqP3/PP1N4/2KR3R w - - 3 27", "h5h7"], // Lichess 005wy
  "race-5": ["2kq3r/pp2np2/2b1pb2/1N5p/5B2/8/PPP1QPPP/4R1K1 b - - 3 19", "f6d4"], // Lichess 023gY
  "colour-complex-1": ["r3r1k1/p1p4p/3b4/4p1qN/8/1P1b1Q2/P2P1PP1/B5KR b - - 2 22", "e5e4"], // Lichess 00KNK
  "colour-complex-5": ["4rk2/p1q5/1p3Q1b/8/1p5N/2P1p3/P3P3/2K5 b - - 0 43", "c7f7"], // Lichess 005Bm
  "king-hunt-1": ["1r2r1k1/3nbppp/p1q1p3/3pR2Q/3B4/3B4/PPP2PPP/R5K1 b - - 9 19", "g7g6"], // Lichess 02SQK
  "king-hunt-5": ["r3r1k1/pp3pB1/2q3pp/3R1b2/8/P4Q2/BP3PPP/1R4K1 b - - 0 23", "f5b1"], // Lichess 00TJN
  "switch-1": ["2k4r/q5p1/p2rpn1p/8/1RQP4/2P1P3/1P4PP/R5K1 b - - 0 25", "a7c7"], // Lichess 00UqU
  "switch-5": ["6r1/pppk4/2n1q3/3p2rp/3PP3/2P4P/PP2QRP1/RN4K1 w - - 1 24", "e4d5"], // Lichess 02nkx
  "missed-threat-1": ["r4q1k/1p4pp/1n2Q1pN/p3P3/Pbp1P3/3p4/1P2B1PP/5RK1 b - - 5 25", "d3e2"], // Lichess 01oma
  "missed-threat-5": ["2r2r1k/3b3n/p6q/1p1nN3/7P/3P2Q1/PPP2P2/1K4RR b - - 0 30", "d7f5"], // Lichess 00rqm
  "cash-in-1": ["r5k1/p2Q1pp1/1p2P1rp/2p5/P1Pp4/5q2/1P3P1P/3RRK2 b - - 0 31", "g6g2"], // Lichess 016b0
  "cash-in-5": ["1r3k2/5PbQ/p2p4/q2Pp1P1/8/3R4/2P1K3/8 b - - 0 32", "a5b5"], // Lichess 0048r
  "quiet-move-1": ["r1bq3k/ppN2Q1p/2n1p1p1/2p5/2p1P3/3P4/PPP3PP/5R1K b - - 3 20", "a8b8"], // Lichess 0eWnK
  "quiet-move-5": ["1r3rk1/p5bp/2ppb1p1/8/2P2q2/3QN3/PP2PP1P/1RB2RK1 w - - 0 19", "b2b3"], // Lichess 0DJ8X
  "initiative-1": ["1r3rk1/q4ppp/p3Pb2/3nN3/P2P4/7Q/1B4PP/1R3RK1 b - - 0 24", "b8b2"], // Lichess 0091A
  "initiative-5": ["r2qkbnr/pp4pp/2p2p2/4n2b/2B1P3/2N2N2/PPP3PP/R1BQ1RK1 w kq - 0 10", "d1e2"], // Lichess 00C3O
  "compensation-1": ["4r1k1/pp3p2/3p1Ppq/5P2/4r3/6RP/PP3Q2/6RK b - - 2 39", "e4e2"], // Lichess 01A5W
  "compensation-5": ["4r1k1/p2Qqpp1/1bp5/5p1p/1P5P/8/PBP2PP1/3R2K1 w - - 0 24", "d7c6"], // Lichess 00uL7
  "convert-1": ["1q4k1/8/8/P2K4/4Q3/8/8/8 b - - 0 1", "b8c8"],
  "convert-5": ["1r4k1/5p1p/3R2p1/1qN5/3Qp3/7P/5PPK/1r6 b - - 0 35", "b1b4"], // Lichess 00xHQ
  "spot-danger-1": ["r1b2rk1/p2pbpp1/2p4B/2q1P3/8/2nB2Q1/PPP3PP/2KR3R b - - 0 15", "c3a2"], // Lichess 06zIZ
  "spot-danger-5": ["6k1/p3B3/2b2bPQ/q1P5/4p3/P2r4/8/5R1K b - - 0 39", "e4e3"], // Lichess 04ri9
  "rescue-1": ["rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "g1f3"],
  "rescue-5": ["r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 3 5", "f8e7"],
  "shield-f7-1": ["r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3", "d1h5"],
  "shield-f7-5": ["rnb1kbnr/pp1pq1pp/2p2p2/4N3/3PP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5", "d1h5"], // Lichess 02NaQ
  "back-rank-1": ["4r1k1/1p3ppp/8/8/2P5/8/1R3PPP/6K1 b - - 0 1", "b7b6"],
  "back-rank-5": ["r5k1/1pR4N/3p2n1/p2Ppr2/8/7P/qP1Q1P2/4K1R1 b - - 0 24", "a2a1"], // Lichess 03jgY
  "interpose-1": ["rnbqkb1r/pppp1ppp/4pn2/8/2PP4/5N2/PP2PPPP/RNBQKB1R b KQkq - 1 3", "f8b4"],
  "interpose-5": ["r5nr/p1Nk1ppp/1pn5/1Bb1p3/4P3/1Q6/PPP3qP/R1BK3R w - - 3 13", "b3f7"], // Lichess 02Id6
  "exchange-attacker-1": ["r2qk2r/1p3pbp/p1npbnp1/3Np3/4P3/2NB4/PPP2PPP/R1BQK2R b KQkq - 3 11", "f6d5"], // Lichess 02WmY
  "exchange-attacker-5": ["rnbqk2r/ppp2ppp/3bpn2/8/4P3/1BN5/PPPP2PP/R1BQK1NR b KQkq - 0 6", "f6e4"], // Lichess 01Uzs
  "defend-with-tempo-1": ["3q1rk1/ppp2ppp/3b4/8/8/3Q4/PPP2PPP/4NRK1 b - - 0 1", "d8h4"],
  "defend-with-tempo-5": ["1r3rk1/p4p2/2pq3p/4p1p1/4Pnb1/2PB1PB1/P1Q3PP/3R1RK1 b - - 0 18", "d6c5"], // Lichess 00veX
  "disrupt-the-attack-1": ["r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", "f3g5"],
  "disrupt-the-attack-5": ["r1bqk2r/pppp1ppp/2n2n2/8/1bBPP3/5N2/PP3PPP/RNBQK2R w KQkq - 1 7", "c1d2"],
  "double-threat-1": ["5rk1/npp3p1/p3pr1p/2b5/3NR3/4B2P/PPP2PP1/R5K1 w - - 5 22", "e4e6"], // Lichess 00VNr
  "double-threat-5": ["3qn1k1/1b3pb1/pp1P2pp/2p1p3/P1N5/2N4P/1PPQ1PP1/5BK1 w - - 1 23", "c4b6"], // Lichess 04V5S
  "unpin-1": ["rnbqkbnr/ppp2ppp/3p4/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3", "c8g4"],
  "unpin-5": ["5rk1/5p1p/8/5b2/8/5N2/5P1P/3Q1R1K b - - 0 1", "f5g4"],
  "indirect-1": ["2r2rk1/pb1nqpp1/1p5p/3p1B2/3Pn3/2N2N2/PPQ2PPP/2R2RK1 w - - 0 16", "c3d5"], // Lichess 02Smp
  "indirect-5": ["2r5/2r3k1/p1q1b1pp/3pn3/3R4/4P1N1/PQ4PP/R5K1 b - - 7 32", "c6c1"], // Lichess 00dwJ
  "deny-entry-1": ["r5k1/pp3ppp/2p5/8/8/2P5/PP3PPP/R5K1 b - - 0 1", "a8d8"],
  "deny-entry-5": ["1k1r4/2p5/1p5p/nQ4p1/P7/2P1B2q/1P3P2/2K1R3 w - - 0 33", "e3b6"], // Lichess 1fI81
  "prophylaxis-1": ["r1bqk2r/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 b kq - 0 8", "e8g8"],
  "prophylaxis-5": ["rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 0 5", "a7a6"],
  "sacrifice-defence-1": ["2r3k1/5pb1/p5pp/1p2p3/1B1rR3/P3R2P/Bn3PP1/6K1 b - - 9 31", "b2d3"], // Lichess 03lR8
  "sacrifice-defence-5": ["5rr1/pk2q2p/2p1p3/4Qn2/1P6/8/P4PPP/2R2RK1 b - - 0 30", "g8g2"], // Lichess 02HG7
  "shelter-1": ["r1bqk2r/2p1bppp/p1np1n2/1p2p3/4P3/1B3N2/PPPP1PPP/RNBQR1K1 w kq - 0 8", "c2c3"],
  "shelter-5": ["r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5", "d7d6"],
  "neutralize-1": ["4r1k1/pp3p1p/3p2p1/8/3n4/P2RN2q/1P6/1B1Q2K1 b - - 0 33", "h3g3"], // Lichess 06AH0
  "neutralize-5": ["2k3r1/pp1b1p2/2pp1q2/4p3/2BPP2P/2Q2nb1/PPP5/2K2R1R b - - 0 23", "e5d4"], // Lichess 02ZlS
  "cramped-1": ["r1b2rk1/1pq1bppp/p1nppn2/8/3NPP2/2N1B3/PPP1B1PP/R2Q1R1K w - - 0 11", "a2a4"],
  "cramped-5": ["rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3", "b1d2"],
  "give-back-1": ["rnbqkbnr/pppp1ppp/8/8/4Pp2/8/PPPP2PP/RNBQKBNR w KQkq - 0 3", "g1f3"],
  "give-back-5": ["rnbqkbnr/pppp1ppp/8/8/2p1P3/8/PB3PPP/RN1QKBNR w KQkq - 0 5", "f1c4"],
  "central-reply-1": ["rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3", "f2f4"],
  "central-reply-5": ["rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "f2f4"],
  "escape-route-1": ["2r2rk1/pp2qp2/4p3/3p2P1/3P4/P1N4Q/1PP5/1R4K1 b - - 0 30", "e7g5"], // Lichess 013Kj
  "escape-route-5": ["r1bk3r/ppp2ppp/8/8/8/4P1P1/PP1P1bBP/R1Bn1K1R b - - 0 11", "h8e8"], // Lichess 03mei
  "exchange-sac-1": ["8/8/1r6/8/8/2K5/1P3kp1/1R6 b - - 5 57", "g2g1q"], // Lichess 0xxmT
  "exchange-sac-5": ["7k/5Bp1/3p3p/8/4P1n1/r1rP4/6PP/1R1R2K1 b - - 0 36", "c3d3"], // Lichess 00xDW
  "perpetual-1": ["5r1k/1p3p1p/8/p7/4Q3/8/7K/8 b - - 0 1", "b7b6"],
  "perpetual-5": ["5r1k/2pp1p1p/8/8/6Q1/8/8/7K b - - 0 1", "d7d6"],
  "fortress-1": ["8/8/p5b1/2k5/8/8/1K6/8 b - - 0 1", "a6a5"],
  "fortress-5": ["8/8/8/2b2k1p/8/8/6K1/8 b - - 0 1", "h5h4"],
  "practical-1": ["8/8/5k1p/6p1/1R4PP/1p2KP2/8/1r6 w - - 0 43", "h4h5"], // Lichess 003aS
  "practical-5": ["7R/8/8/6p1/2p1p1k1/2PbK2p/P7/8 w - - 4 71", "e3f2"], // Lichess 00CMj
  "stalemate-1": ["1k6/R7/8/8/8/8/4q3/7K b - - 0 1", "e2f2"],
  "stalemate-5": ["2k4K/4q3/8/8/8/1R6/8/8 b - - 0 1", "e7f7"],
  "liquidate-1": ["3r4/3p1p2/pp1Rrkp1/7p/bPP1P3/2P2P1P/3RN1P1/6K1 w - - 4 34", "e2f4"], // Lichess 14epa
  "liquidate-5": ["4r1k1/1q3ppp/3B1n2/p2P4/8/Pp3Q1P/5PPN/1R4K1 w - - 0 27", "f3b3"], // Lichess 00bFH
  "connected-passers-1": ["8/8/8/8/1pk5/2p5/4K3/5R2 b - - 0 1", "b4b3"],
  "connected-passers-5": ["8/1R6/8/8/3kp3/3p4/6K1/8 b - - 0 1", "e4e3"],
  "active-defence-1": ["8/8/8/4p3/3k4/8/8/R5K1 b - - 0 1", "e5e4"],
  "active-defence-5": ["8/8/8/8/4pk2/8/R7/6K1 b - - 0 1", "e4e3"],
  "central-control-1": ["rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 2", "d7d6"],
  "central-control-5": ["rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1", "d7d5"],
  "piece-activity-1": ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", "e7e5"],
  "piece-activity-5": ["rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2", "e7e6"],
  "free-the-bishop-1": ["rnbqkb1r/pppp1ppp/4pn2/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3", "g1f3"],
  "free-the-bishop-5": ["rnbqkbnr/ppp1pppp/8/3p4/8/5NP1/PPPPPP1P/RNBQKB1R b KQkq - 0 2", "g8f6"],
  "open-file-1": ["5rk1/ppp2ppp/8/4p3/4P3/2P5/PP3PPP/R5K1 b - - 0 1", "c7c6"],
  "open-file-5": ["5rk1/pp3ppp/3p4/8/3P4/8/PP3PPP/R5K1 b - - 0 1", "d6d5"],
  "knight-outpost-1": ["5rk1/pp3pbp/3pp1p1/2p5/2P1P3/3P4/PP3PPP/1N3RK1 b - - 0 1", "e6e5"],
  "knight-outpost-5": ["5rk1/pp3ppp/2n5/2p1p3/8/8/PPBP1PPP/5RK1 w - - 0 1", "d2d3"],
  "bishop-scope-1": ["r1b1kbnr/pp3ppp/1qn1p3/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R w KQkq - 0 6", "a2a3"],
  "bishop-scope-5": ["rnbqkb1r/pp2pppp/2p2n2/8/2pP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 0 5", "a2a4"],
  "weak-square-1": ["r1bqkb1r/1p2pppp/p1np1n2/1N4B1/4P3/2N5/PPP2PPP/R2QKB1R b KQkq - 0 7", "e7e5"],
  "weak-square-5": ["4r1k1/pbp2ppp/1p6/4p3/2P1P3/2N5/PP3PPP/4R1K1 b - - 0 1", "c7c5"],
  "pawn-chain-1": ["rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3", "e4e5"],
  "pawn-chain-5": ["rnbq1rk1/ppp1ppbp/3p1np1/8/2PPP3/2N2N2/PP3PPP/R1BQKB1R w KQ - 2 6", "f1e2"],
  "bishop-pair-1": ["rnbq1rk1/ppp2ppp/4pn2/3p4/1bPP4/P1NBP3/1P3PPP/R1BQK1NR b KQ - 0 6", "b4c3"],
  "bishop-pair-5": ["rnbqk2r/ppp2ppp/4pn2/3p4/1bPP4/P1N5/1PQ1PPPP/R1B1KBNR b KQkq - 0 5", "b4c3"],
  "minor-match-1": ["r1bq1rk1/ppp1npbp/3p1np1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 1 9", "f3e1"],
  "minor-match-5": ["5rk1/pp3pbp/2pp2p1/3Pp3/2P1P3/8/PP3PPP/1N3RK1 b - - 0 1", "c6c5"],
  "seventh-1": ["5rk1/pp3ppp/4p3/8/4P3/8/PP3PPP/2R3K1 b - - 0 1", "e6e5"],
  "seventh-5": ["3r2k1/pp3ppp/2p5/8/8/8/PPP2PPP/R5K1 w - - 0 1", "c2c3"],
  "doubled-1": ["r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4", "b5c6"],
  "doubled-5": ["r1bq1rk1/pppp1ppp/2n2n2/1B2p3/1b2P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 0 6", "b5c6"],
  "isolated-1": ["rnbq1rk1/ppp1bppp/5n2/8/2pP4/2N2N2/PP3PPP/R1BQKB1R w KQ - 0 8", "f1c4"],
  "isolated-5": ["rnbq1rk1/pp2bppp/5n2/2pp2B1/3P4/2NBP3/PP3PPP/R2QK1NR w KQ - 0 8", "d4c5"],
  "pawn-break-1": ["r1bq1rk1/p1pnnpbp/1p1p2p1/3Pp3/2P1P3/2NN4/PP2BPPP/R1BQ1RK1 w - - 0 11", "a2a3"],
  "pawn-break-5": ["rn1qkbnr/pp3ppp/2p1p3/3pPb2/3P4/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5", "f1e2"],
  "space-1": ["rnbq1rk1/ppp2pbp/3p1np1/4p3/2PPP3/2N2N2/PP2BPPP/R1BQ1RK1 b - - 1 7", "b8c6"],
  "space-5": ["rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2", "d7d5"],
  "good-trade-1": ["r1bqkbnr/1pp2ppp/p1p5/4p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 1 5", "c8g4"],
  "good-trade-5": ["rnbq1rk1/pppp1ppp/4pn2/8/1bPP4/2N5/PPQ1PPPP/R1B1KBNR w KQ - 0 5", "a2a3"],
  "hanging-pawns-1": ["2r1r1k1/5ppp/5n2/2pp4/8/5N2/PP3PPP/R3R1K1 w - - 0 1", "a1d1"],
  "hanging-pawns-5": ["1nr1r1k1/pp3ppp/8/8/2PP4/5N2/5PPP/R2R2K1 b - - 0 1", "b8c6"],
  "majority-1": ["8/pp2kppp/8/8/8/8/PPP2KPP/8 b - - 0 1", "e7f6"],
  "majority-5": ["8/p5k1/1p3ppp/8/8/PPP3PP/6K1/8 b - - 0 1", "a7a6"],
  "blockade-1": ["2b2rk1/pp3ppp/3p4/8/8/5N2/PP3PPP/5RK1 b - - 0 1", "d6d5"],
  "blockade-5": ["5rk1/pp3ppp/2n5/8/8/4P3/PP3PPP/2B2RK1 w - - 0 1", "e3e4"],
  "reroute-1": ["r1bqr1k1/2pnbppp/p2p1n2/1p2p3/3PP3/2P2N1P/PPBN1PP1/R1BQR1K1 b - - 4 12", "c8b7"],
  "reroute-5": ["r1bq1rk1/4bppp/p2p1n2/npp1p3/3PP3/2P2N1P/PPB2PP1/RNBQR1K1 b - - 0 11", "d8c7"],
  "minority-1": ["r1bqrnk1/1p2bppp/2p2n2/p2p2B1/3P4/P1NBPN2/1PQ2PPP/1R3RK1 b - - 0 12", "e7d6"],
  "minority-5": ["r1r3k1/ppp2ppp/8/3p4/1P1P4/P3P3/5PPP/1RR3K1 b - - 0 1", "c7c6"],
  "two-weaknesses-1": ["8/8/p3kppp/Pp6/1P2KP1P/6P1/8/8 b - - 0 1", "h6h5"],
  "two-weaknesses-5": ["8/8/pp2kppp/1P6/P3KPPP/8/8/8 b - - 0 1", "a6a5"],
  "restrict-1": ["rnbqkb1r/pp1ppppp/5n2/2pP4/2P5/8/PP2PPPP/RNBQKBNR b KQkq - 0 3", "b7b5"],
  "restrict-5": ["rnbq1rk1/1p2bppp/p2p1n2/4p3/4P3/1NN1B3/PPP1BPPP/R2Q1RK1 b - - 5 9", "c8e6"],
  "convert-edge-1": ["3r4/pp3pk1/6pp/8/1P6/P3KPPP/8/2R5 b - - 0 1", "b7b6"],
  "convert-edge-5": ["8/8/8/4kppp/8/4KPPP/8/8 b - - 0 35", "f5f4"], // Lichess 16Ull
  "transform-1": ["r1b2rk1/3n1p1p/p2p1p2/1p1Nq3/4P3/1PP2Q2/1P3PPP/R4RK1 b - - 0 16", "c8b7"], // Lichess 046tY
  "transform-5": ["r2qr1k1/p1p1bpBp/2pp1n2/5b2/4P2P/6Q1/PPP2PP1/RN2K2R b KQ - 1 12", "f5g4"], // Lichess 03CF0
  "waiting-1": ["8/4k3/p7/4KP2/8/8/P7/8 b - - 0 1", "a6a5"],
  "waiting-5": ["8/3k4/7p/3K2P1/8/8/7P/8 b - - 0 1", "h6h5"],
  "imbalance-1": ["3r2k1/6pp/pp6/2p5/5rP1/P2pRP1P/1P1N2K1/2R5 w - - 1 27", "c1c4"], // Lichess 0LrOo
  "imbalance-5": ["8/1r1P1Bk1/4P3/p3n1p1/P7/6P1/6PK/8 b - - 0 44", "b7b8"], // Lichess 1C70E
  "endgame-choice-1": ["5rk1/p2b1ppp/1p6/1P1n4/Pq3PP1/1B1P3P/1K6/2Q1R3 b - - 0 26", "f8c8"], // Lichess 2IgFZ
  "endgame-choice-5": ["rnbq3r/ppp2kpp/3b4/3p3Q/4n3/3B4/PPPP1PPP/RNB1K2R b KQ - 1 7", "g7g6"], // Lichess 04HJt
  "escort-1": ["5k2/8/3KP3/8/8/8/8/8 b - - 0 1", "f8e8"],
  "rook-pawn-1": ["1k6/8/K7/8/P7/8/8/8 w - - 0 1", "a4a5"],
  "key-squares-1": ["2k5/8/8/4K3/4P3/8/8/8 b - - 0 1", "c8d7"],
  "square-rule-1": ["4k3/8/8/8/8/P7/8/6K1 w - - 0 1", "a3a4"],
  "breakthrough-1": ["7k/ppp5/8/PPP5/8/8/8/7K b - - 0 1", "h8h7"],
  "reti-1": ["7K/8/k1P4p/8/8/8/8/8 b - - 0 1", "h6h5"],
};

export function trainingSetup(exercise: Exercise) {
  if (exercise.initialFen && exercise.lastMove) {
    return { initialFen: exercise.initialFen, lastMove: exercise.lastMove };
  }
  const start = starts[exercise.id];
  if (!start) return;
  const [initialFen, uci] = start;
  const move = new Chess(initialFen).move(uci);
  if (positionKey({ fen: move.after }) !== positionKey(exercise)) return;
  return { initialFen, lastMove: { from: move.from, to: move.to } };
}
