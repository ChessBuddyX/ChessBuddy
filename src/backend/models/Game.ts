import mongoose, { Schema, model, models } from "mongoose";

import type {
    ChessGame,
    ChessMoveData,
    VariationNode,
} from "@/types/chess/game";

// -------------------- MOVE SCHEMA --------------------

const moveSchema = new Schema<ChessMoveData>(
    {
        color: {
            type: String,
            enum: ["w", "b"],
            required: true,
        },
        from: { type: String, required: true },
        to: { type: String, required: true },
        piece: { type: String, required: true },
        captured: String,
        promotion: String,
        flags: { type: String, required: true },
        san: { type: String, required: true },
        lan: { type: String, required: true },
        before: { type: String, required: true },
        after: { type: String, required: true },
    },
    {
        _id: false,
    }
);

// -------------------- VARIATION NODE SCHEMA --------------------

const variationNodeSchema = new Schema<VariationNode>(
    {
        id: {
            type: String,
            required: true,
        },
        parentId: {
            type: String,
            default: null,
        },
        move: {
            type: moveSchema,
            default: null,
        },
        fen: {
            type: String,
            required: true,
        },
        childrenIds: {
            type: [String],
            default: [],
        },
        mainChildId: {
            type: String,
            default: null,
        },
        lastVisitedChildId: {
            type: String,
            default: null,
        },
    },
    {
        _id: false,
    }
);

// -------------------- GAME SCHEMA --------------------

const gameSchema = new Schema<ChessGame>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            default: null,
        },
        title: {
            type: String,
            trim: true,
            default: "Untitled game",
            maxlength: 100,
        },
        nodes: {
            type: Map,
            of: variationNodeSchema,
            required: true,
        },
        currentNodeId: {
            type: String,
            required: true,
            default: "root",
        },
        forwardNodeIds: {
            type: [String],
            default: [],
        },
        source: {
            type: String,
            enum: ["manual", "pgn"],
            default: "manual",
            required: true,
        },
        metadata: {
            type: Schema.Types.Mixed,
            default: {},
        },
        schemaVersion: {
            type: Number,
            required: true,
            default: 1,
        },
    },
    {
        timestamps: true,
        versionKey: "__v",
        optimisticConcurrency: true,
        minimize: false,
    }
);

// -------------------- INDEXES --------------------

gameSchema.index({ userId: 1, updatedAt: -1 });

// -------------------- MODEL --------------------

const Game =
    (models.Game as mongoose.Model<ChessGame>) ||
    model<ChessGame>("Game", gameSchema);

export default Game;