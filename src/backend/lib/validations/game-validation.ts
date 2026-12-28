import { z } from "zod";

const moveSchema = z.object({
    color: z.enum(["w", "b"]),
    from: z.string(),
    to: z.string(),
    piece: z.string(),
    captured: z.string().optional(),
    promotion: z.string().optional(),
    flags: z.string(),
    san: z.string(),
    lan: z.string(),
    before: z.string(),
    after: z.string(),
});

const variationNodeSchema = z.object({
    id: z.string().min(1),
    comment: z.string().trim().max(4000).optional(),
    parentId: z.string().nullable(),
    move: moveSchema.nullable(),
    fen: z.string().min(1),
    childrenIds: z.array(z.string()),
    mainChildId: z.string().nullable(),
    lastVisitedChildId: z.string().nullable(),
});

const gameMetadataSchema = z.object({
    event: z.string().optional(),
    site: z.string().optional(),
    date: z.string().optional(),
    round: z.string().optional(),
    white: z.string().optional(),
    black: z.string().optional(),
    result: z.string().optional(),
    eco: z.string().optional(),
    opening: z.string().optional(),
});

export const updateGameSchema = z.object({
    title: z.string().trim().min(1).max(100).optional(),

    nodes: z.record(z.string(), variationNodeSchema),

    currentNodeId: z.string().min(1),
    forwardNodeIds: z.array(z.string()),

    source: z.enum(["manual", "pgn", "chesscom", "bot"]).optional(),
    metadata: gameMetadataSchema.optional(),

    __v: z.number().int().nonnegative(),
});

export type UpdateGameData = z.infer<typeof updateGameSchema>;

export const analysisSchema = updateGameSchema.pick({
    nodes: true,
    currentNodeId: true,
    forwardNodeIds: true,
}).extend({
    metadata: z.object({
        white: z.string().trim().max(50).optional(),
        black: z.string().trim().max(50).optional(),
    }).optional(),
});

export function validateVariationTree(
    nodes: UpdateGameData["nodes"],
    currentNodeId: string,
    forwardNodeIds: string[]
): boolean {
    const root = nodes.root;

    if (
        !root ||
        root.id !== "root" ||
        root.parentId !== null ||
        root.move !== null
    ) {
        return false;
    }

    if (!nodes[currentNodeId]) {
        return false;
    }

    if (!forwardNodeIds.every((id) => Boolean(nodes[id]))) {
        return false;
    }

    for (const [nodeId, node] of Object.entries(nodes)) {
        if (node.id !== nodeId) {
            return false;
        }

        if (
            new Set(node.childrenIds).size !==
            node.childrenIds.length
        ) {
            return false;
        }

        if (
            node.mainChildId !== null &&
            !node.childrenIds.includes(node.mainChildId)
        ) {
            return false;
        }

        if (
            node.lastVisitedChildId !== null &&
            !node.childrenIds.includes(node.lastVisitedChildId)
        ) {
            return false;
        }

        for (const childId of node.childrenIds) {
            const child = nodes[childId];

            if (!child || child.parentId !== nodeId) {
                return false;
            }
        }

        if (nodeId !== "root") {
            const parent = node.parentId
                ? nodes[node.parentId]
                : undefined;

            if (!parent || !parent.childrenIds.includes(nodeId)) {
                return false;
            }
        }
    }

    // Check reachability and cycles.
    const visited = new Set<string>();
    const visiting = new Set<string>();

    function visit(nodeId: string): boolean {
        if (visiting.has(nodeId)) return false;
        if (visited.has(nodeId)) return true;

        const node = nodes[nodeId];

        if (!node) return false;

        visiting.add(nodeId);

        for (const childId of node.childrenIds) {
            if (!visit(childId)) return false;
        }

        visiting.delete(nodeId);
        visited.add(nodeId);

        return true;
    }

    return (
        visit("root") &&
        visited.size === Object.keys(nodes).length
    );
}
