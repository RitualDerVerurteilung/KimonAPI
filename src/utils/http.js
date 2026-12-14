import { config } from "../config.js";

export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// Положительное целое в пределах int4 из path-параметра / body
export const parseId = (value, name = "id") => {
    const n = typeof value === "number" ? value : /^\d+$/.test(String(value ?? "")) ? Number(value) : NaN;
    if (!Number.isInteger(n) || n < 1 || n > 2147483647) {
        throw new HttpError(400, `Invalid ${name}`);
    }
    return n;
};

// Query: sort=asc|desc (по title), filter=<подстрока title>, page=<номер, с 1>
export const parseListQuery = (query) => {
    const sort = query.sort === undefined ? "asc" : String(query.sort).toLowerCase();
    if (sort !== "asc" && sort !== "desc") throw new HttpError(400, "sort must be 'asc' or 'desc'");

    const filter = typeof query.filter === "string" && query.filter.trim() ? query.filter.trim() : null;

    let page = 1;
    if (query.page !== undefined) {
        if (!/^\d+$/.test(String(query.page)) || Number(query.page) < 1 || Number(query.page) > 1e6) {
            throw new HttpError(400, "page must be a positive integer");
        }
        page = Number(query.page);
    }
    const limit = config.pageSize;
    return { sort, filter, page, limit, offset: (page - 1) * limit };
};

export const paginated = (data, total, { page, limit }) => ({
    data,
    page,
    limit,
    total,
    total_pages: Math.ceil(total / limit),
});
