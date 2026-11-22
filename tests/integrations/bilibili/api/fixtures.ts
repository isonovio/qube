export function videoResponse() {
    return {
        code: 0,
        data: {
            bvid: "BV1Example",
            title: "Example",
            pubdate: 1700000000,
            ctime: 1600000000,
            owner: { mid: 123, name: "Owner" },
            videos: 2,
            pages: [
                { cid: 202, page: 2, part: "Second", duration: 120 },
                { cid: 101, page: 1, part: "First", duration: 60 },
            ],
        },
    };
}
