import { hasChildren, Node, NodeWithChildren } from "domhandler";

/**
 * Given an array of nodes, remove any member that is contained by another.
 *
 * @param nodes Nodes to filter.
 * @returns Remaining nodes that aren't subtrees of each other.
 */
export function removeSubsets(nodes: Node[]): Node[] {
    // Iterating the set also drops repeats, keeping the first occurrence.
    const members = new Set(nodes);
    // Ancestors already walked, and whether they are inside a member.
    const known = new Map<NodeWithChildren, boolean>();
    let kept = 0;

    members.forEach((node) => {
        let ancestor = node.parent;
        while (ancestor && !members.has(ancestor) && !known.has(ancestor)) {
            ancestor = ancestor.parent;
        }
        const contained =
            ancestor !== null &&
            (members.has(ancestor) || known.get(ancestor) === true);
        for (
            let walked = node.parent;
            walked && walked !== ancestor;
            walked = walked.parent
        ) {
            known.set(walked, contained);
        }
        if (!contained) {
            // Only write when the slot changes, so an unchanged input is never written to.
            if (nodes[kept] !== node) nodes[kept] = node;
            kept++;
        }
    });

    if (kept !== nodes.length) nodes.length = kept;
    return nodes;
}

// Source: http://dom.spec.whatwg.org/#dom-node-comparedocumentposition
export const enum DocumentPosition {
    DISCONNECTED = 1,
    PRECEDING = 2,
    FOLLOWING = 4,
    CONTAINS = 8,
    CONTAINED_BY = 16,
}

/**
 * Compare the position of one node against another node in any other document.
 * The return value is a bitmask with the following values:
 *
 * Document order:
 * > There is an ordering, document order, defined on all the nodes in the
 * > document corresponding to the order in which the first character of the
 * > XML representation of each node occurs in the XML representation of the
 * > document after expansion of general entities. Thus, the document element
 * > node will be the first node. Element nodes occur before their children.
 * > Thus, document order orders element nodes in order of the occurrence of
 * > their start-tag in the XML (after expansion of entities). The attribute
 * > nodes of an element occur after the element and before its children. The
 * > relative order of attribute nodes is implementation-dependent./
 *
 * Source:
 * http://www.w3.org/TR/DOM-Level-3-Core/glossary.html#dt-document-order
 *
 * @param nodeA The first node to use in the comparison
 * @param nodeB The second node to use in the comparison
 * @returns A bitmask describing the input nodes' relative position.
 *
 * See http://dom.spec.whatwg.org/#dom-node-comparedocumentposition for
 * a description of these values.
 */
export function compareDocumentPosition(nodeA: Node, nodeB: Node): number {
    const aParents = [];
    const bParents = [];

    if (nodeA === nodeB) {
        return 0;
    }

    let current = hasChildren(nodeA) ? nodeA : nodeA.parent;
    while (current) {
        aParents.push(current);
        current = current.parent;
    }
    current = hasChildren(nodeB) ? nodeB : nodeB.parent;
    while (current) {
        bParents.push(current);
        current = current.parent;
    }

    // The chains run leaf to root; compare them from the root end.
    let a = aParents.length - 1;
    let b = bParents.length - 1;
    while (a >= 0 && b >= 0 && aParents[a] === bParents[b]) {
        a--;
        b--;
    }

    if (a === aParents.length - 1) {
        return DocumentPosition.DISCONNECTED;
    }

    const sharedParent = aParents[a + 1];
    const siblings = sharedParent.children;
    const aSibling = aParents[a];
    const bSibling = bParents[b];

    if (siblings.indexOf(aSibling) > siblings.indexOf(bSibling)) {
        if (sharedParent === nodeB) {
            return DocumentPosition.FOLLOWING | DocumentPosition.CONTAINED_BY;
        }
        return DocumentPosition.FOLLOWING;
    }
    if (sharedParent === nodeA) {
        return DocumentPosition.PRECEDING | DocumentPosition.CONTAINS;
    }
    return DocumentPosition.PRECEDING;
}

/**
 * Sort an array of nodes based on their relative position in the document and
 * remove any duplicate nodes. If the array contains nodes that do not belong
 * to the same document, sort order is unspecified.
 *
 * @param nodes Array of DOM nodes.
 * @returns Collection of unique nodes, sorted in document order.
 */
export function uniqueSort<T extends Node>(nodes: T[]): T[] {
    // Keep the last occurrence of each node, as `includes(node, i + 1)` did; `filter` skips holes.
    const lastIndex = new Map<T, number>();
    for (let idx = 0; idx < nodes.length; idx++) {
        if (idx in nodes) lastIndex.set(nodes[idx], idx);
    }
    nodes = nodes.filter((node, idx) => lastIndex.get(node) === idx);

    nodes.sort((a, b) => {
        const relative = compareDocumentPosition(a, b);
        if (relative & DocumentPosition.PRECEDING) {
            return -1;
        } else if (relative & DocumentPosition.FOLLOWING) {
            return 1;
        }
        return 0;
    });

    return nodes;
}
