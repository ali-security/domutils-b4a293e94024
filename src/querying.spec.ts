import { parseDocument } from "htmlparser2";
import type { Element } from "domhandler";
import { existsOne, findOne } from "./querying";

describe("querying", () => {
    describe("findOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(`${"<div>".repeat(20_000)}<p></p>`);
            expect(findOne(() => false, nodes.children)).toBeNull();
            let visited = 0;
            const found = findOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes.children);
            expect(found).toBeTruthy();
            expect(visited).toBe(20_001);
        });

        it("returns the first matching element in document order", () => {
            const nodes = parseDocument(
                "text<div><span id=first></span></div><span id=second></span>"
            );
            expect(
                findOne((element) => element.name === "span", nodes.children)
                    ?.attribs.id
            ).toBe("first");
        });

        it("only checks the given nodes when `recurse` is false", () => {
            const nodes = parseDocument(
                "<div><span id=first></span></div><span id=second></span>"
            );
            expect(
                findOne(
                    (element) => element.name === "span",
                    nodes.children,
                    false
                )?.attribs.id
            ).toBe("second");
        });

        it("returns `null` if no element matches", () => {
            const nodes = parseDocument("<div><span></span></div>text");
            expect(
                findOne((element) => element.name === "p", nodes.children)
            ).toBeNull();
        });
    });

    describe("existsOne", () => {
        it("searches deeply nested nodes without overflowing", () => {
            const nodes = parseDocument(`${"<div>".repeat(20_000)}<p></p>`);
            expect(existsOne(() => false, nodes.children)).toBe(false);
            let visited = 0;
            const isFound = existsOne((node) => {
                visited++;
                return node.name === "p";
            }, nodes.children);
            expect(isFound).toBeTruthy();
            expect(visited).toBe(20_001);
        });

        it("reads each child list once, at shallow and deep nesting", () => {
            for (const depth of [1, 300]) {
                const nodes = parseDocument(`${"<div>".repeat(depth)}<p></p>`);
                let parent = nodes.children[0] as Element;
                while ((parent.children[0] as Element).name === "div") {
                    parent = parent.children[0] as Element;
                }
                const { children } = parent;
                let reads = 0;
                Object.defineProperty(parent, "children", {
                    get: () => {
                        reads++;
                        return children;
                    },
                });
                expect(
                    existsOne((element) => element.name === "p", nodes.children)
                ).toBe(true);
                expect(reads).toBe(1);
            }
        });

        it("visits a sibling that the callback appends", () => {
            const nodes = parseDocument("<a></a>");
            const [appended] = parseDocument("<b></b>").children;
            const isFound = existsOne((element) => {
                if (element.name === "a") nodes.children.push(appended);
                return element.name === "b";
            }, nodes.children);
            expect(isFound).toBe(true);
        });

        it("should find elements", () => {
            const nodes = parseDocument("text<div><span></span></div>");
            expect(
                existsOne((element) => element.name === "span", nodes.children)
            ).toBe(true);
            expect(
                existsOne((element) => element.name === "p", nodes.children)
            ).toBe(false);
        });
    });
});
