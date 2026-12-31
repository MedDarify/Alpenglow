import { type BaseQueryFn, createApi, type FetchArgs, fetchBaseQuery, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { toast } from "sonner";
import type { Problem } from "@/lib/problem";
import type * as T from "@/lib/types";

const raw = fetchBaseQuery({ baseUrl: "/api", credentials: "same-origin" });

function problemOf(e: FetchBaseQueryError): Problem {
  if (typeof e.status !== "number") return { status: 0, message: "No connection. Check your network and try again." };
  const data = e.data as { message?: unknown; field?: unknown } | null | undefined;
  if (typeof data?.message === "string") return { status: e.status, message: data.message, ...(typeof data.field === "string" && { field: data.field }) };
  return { status: e.status, message: e.status >= 500 ? "Alpenglow does not answer right now. Try again in a moment." : "That did not work. Try again." };
}

/** fetchBaseQuery, with errors turned into words a person can read. */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, Problem> = async (args, call, extra) => {
  const { data, error, meta } = await raw(args, call, extra);
  if (error?.status === 401 && !/^(start|enter)$/.test(call.endpoint)) call.dispatch(api.util.invalidateTags(["Start"]));
  return error ? { error: problemOf(error), meta } : { data, meta };
};

/** Leaves out empty filters, so the same question always has the same cache entry. */
const get = (url: string, params: Record<string, string | undefined | null> = {}) => ({ url, params: Object.fromEntries(Object.entries(params).filter(([, v]) => v)) });
const send = (method: string) => (url: string, body: unknown = {}) => ({ url, method, body });
const [post, put, del] = ["POST", "PUT", "DELETE"].map(send);

export type Which = { quarter?: string; who?: string };
const NEWS = ["Deal", "Contact", "Mail", "Event", "Task", "Sequence", "Promise", "Notice"] as const satisfies readonly T.Tag[];
const tags = ["Start", ...NEWS] as const;

/**
 * One API for the whole app. A query says which data it shows (providesTags). The server tells every open browser which
 * data has changed, and RTK Query loads what is on the screen again.
 */
export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: tags,
  refetchOnReconnect: true,
  keepUnusedDataFor: 120,
  endpoints: (b) => ({
    samples: b.query<T.Sample[], void>({ query: () => "/samples" }),
    enter: b.mutation<T.Done, T.Enter>({ query: (x) => post("/session", x) }),
    leave: b.mutation<T.Done, void>({ query: () => del("/session") }),
    startAgain: b.mutation<T.Done, void>({ query: () => post("/sample"), invalidatesTags: [...tags] }),
    start: b.query<T.Start, void>({ query: () => "/start", providesTags: ["Start"], keepUnusedDataFor: 3600 }),

    figures: b.query<T.FiguresPage, Which>({ query: (w) => get("/figures", w), providesTags: ["Deal", "Promise", "Contact"] }),
    promise: b.mutation<T.Done, T.NewPromise>({ query: (x) => put("/promise", x), invalidatesTags: ["Promise"] }),

    contacts: b.query<T.Contact[], void>({ query: () => "/contacts", providesTags: ["Contact"] }),
    contact: b.query<T.ContactPage, string>({ query: (id) => `/contacts/${id}`, providesTags: ["Contact", "Deal", "Mail", "Event"] }),
    addContact: b.mutation<T.ContactPage, T.SaveContact>({ query: (x) => post("/contacts", x), invalidatesTags: ["Contact"] }),
    saveContact: b.mutation<T.ContactPage, { id: string } & T.SaveContact>({ query: ({ id, ...x }) => put(`/contacts/${id}`, x), invalidatesTags: ["Contact"] }),
    follow: b.mutation<T.ContactPage, { id: string; on: boolean }>({ query: ({ id, on }) => put(`/contacts/${id}/follow`, { on }), invalidatesTags: ["Contact"] }),
    logContact: b.mutation<T.ContactPage, { id: string } & T.NewDoing>({ query: ({ id, ...x }) => post(`/contacts/${id}/doings`, x), invalidatesTags: ["Contact", "Deal"] }),
    accounts: b.query<T.Account[], void>({ query: () => "/accounts", providesTags: ["Contact", "Deal"] }),
    account: b.query<T.AccountPage, string>({ query: (id) => `/accounts/${id}`, providesTags: ["Contact", "Deal"] }),

    deals: b.query<T.Deal[], Which>({ query: (w) => get("/deals", w), providesTags: ["Deal"] }),
    deal: b.query<T.DealPage, string>({ query: (id) => `/deals/${id}`, providesTags: ["Deal", "Mail", "Event"] }),
    addDeal: b.mutation<T.DealPage, T.NewDeal>({ query: (x) => post("/deals", x), invalidatesTags: ["Deal"] }),
    changeDeal: b.mutation<T.DealPage, { id: string } & T.ChangeDeal>({ query: ({ id, ...x }) => put(`/deals/${id}`, x), invalidatesTags: ["Deal"] }),
    moveDeal: b.mutation<T.DealPage, { id: string } & T.MoveDeal>({
      query: ({ id, ...x }) => post(`/deals/${id}/stage`, x),
      // The card is in its new place at once. It goes back when the server says no.
      async onQueryStarted({ id, to }, { dispatch, queryFulfilled, getState }) {
        const places = api.util.selectInvalidatedBy(getState(), ["Deal"]).filter((e) => e.endpointName === "deals");
        const done = places.map((e) => dispatch(api.util.updateQueryData("deals", e.originalArgs as Which, (all) => void all.filter((d) => d.id === id).forEach((d) => (d.stage = to)))));
        await queryFulfilled.catch(() => done.forEach((d) => d.undo()));
      },
      invalidatesTags: ["Deal"],
    }),
    setPeople: b.mutation<T.DealPage, { id: string; people: T.SetPerson[] }>({ query: ({ id, people }) => put(`/deals/${id}/people`, people), invalidatesTags: ["Deal"] }),
    logDeal: b.mutation<T.DealPage, { id: string } & T.NewDoing>({ query: ({ id, ...x }) => post(`/deals/${id}/doings`, x), invalidatesTags: ["Deal", "Contact"] }),

    addQuote: b.mutation<T.QuotePage, { deal: string } & T.NewQuote>({ query: ({ deal, ...x }) => post(`/deals/${deal}/quotes`, x), invalidatesTags: ["Deal"] }),
    quote: b.query<T.QuotePage, string>({ query: (id) => `/quotes/${id}`, providesTags: ["Deal"] }),
    saveQuote: b.mutation<T.QuotePage, { id: string } & T.SaveQuote>({ query: ({ id, ...x }) => put(`/quotes/${id}`, x), invalidatesTags: ["Deal"] }),
    quoteStep: b.mutation<T.QuotePage, { id: string; step: "send" | "back" | "countersign" }>({ query: ({ id, step }) => post(`/quotes/${id}/${step}`), invalidatesTags: ["Deal"] }),
    paper: b.query<T.PublicQuote, string>({ query: (token) => `/sign/${token}` }),
    sign: b.mutation<T.PublicQuote, { token: string } & T.Signature>({ query: ({ token, ...x }) => post(`/sign/${token}`, x) }),

    mail: b.query<T.Thread[], { who?: string }>({ query: (w) => get("/mail", w), providesTags: ["Mail"] }),
    thread: b.query<T.ThreadPage, string>({ query: (id) => `/mail/${id}`, providesTags: ["Mail"] }),
    addThread: b.mutation<T.ThreadPage, T.NewThread>({ query: (x) => post("/mail", x), invalidatesTags: ["Mail", "Contact", "Deal"] }),
    reply: b.mutation<T.ThreadPage, { id: string } & T.NewMail>({ query: ({ id, ...x }) => post(`/mail/${id}`, x), invalidatesTags: ["Mail", "Contact", "Deal"] }),
    changeThread: b.mutation<T.ThreadPage, { id: string } & T.ChangeThread>({ query: ({ id, ...x }) => put(`/mail/${id}`, x), invalidatesTags: ["Mail"] }),

    events: b.query<T.Event[], { from: string; to: string }>({ query: (w) => get("/events", w), providesTags: ["Event"] }),
    addEvent: b.mutation<T.Event, T.SaveEvent>({ query: (x) => post("/events", x), invalidatesTags: ["Event"] }),
    saveEvent: b.mutation<T.Event, { id: string } & T.SaveEvent>({ query: ({ id, ...x }) => put(`/events/${id}`, x), invalidatesTags: ["Event"] }),
    dropEvent: b.mutation<T.Done, string>({ query: (id) => del(`/events/${id}`), invalidatesTags: ["Event"] }),

    tasks: b.query<T.Task[], { who?: string }>({ query: (w) => get("/tasks", w), providesTags: ["Task"] }),
    addTask: b.mutation<T.Task, T.NewTask>({ query: (x) => post("/tasks", x), invalidatesTags: ["Task"] }),
    changeTask: b.mutation<T.Task, { id: string } & T.ChangeTask>({
      query: ({ id, ...x }) => put(`/tasks/${id}`, x),
      async onQueryStarted({ id, done, text, dueOn }, { dispatch, queryFulfilled, getState }) {
        const places = api.util.selectInvalidatedBy(getState(), ["Task"]).filter((e) => e.endpointName === "tasks");
        const drawn = places.map((e) =>
          dispatch(
            api.util.updateQueryData("tasks", e.originalArgs as { who?: string }, (all) =>
              void all.filter((t) => t.id === id).forEach((t) => {
                if (done !== undefined) t.doneAt = done ? new Date().toISOString() : null;
                if (text) t.text = text;
                if (dueOn) t.dueOn = dueOn;
              }),
            ),
          ),
        );
        await queryFulfilled.catch(() => drawn.forEach((d) => d.undo()));
      },
      invalidatesTags: ["Task"],
    }),
    dropTask: b.mutation<T.Done, string>({ query: (id) => del(`/tasks/${id}`), invalidatesTags: ["Task"] }),

    sequences: b.query<T.Sequence[], void>({ query: () => "/sequences", providesTags: ["Sequence"] }),
    sequence: b.query<T.SequencePage, string>({ query: (id) => `/sequences/${id}`, providesTags: ["Sequence"] }),
    addSequence: b.mutation<T.SequencePage, T.NewSequence>({ query: (x) => post("/sequences", x), invalidatesTags: ["Sequence"] }),
    setFlow: b.mutation<T.SequencePage, { id: string } & T.SetFlow>({ query: ({ id, ...x }) => put(`/sequences/${id}`, x), invalidatesTags: ["Sequence"] }),
    enrol: b.mutation<T.SequencePage, { id: string } & T.Enrol>({ query: ({ id, ...x }) => post(`/sequences/${id}/people`, x), invalidatesTags: ["Sequence", "Mail", "Task"] }),
    takeOut: b.mutation<T.SequencePage, { id: string; contact: string }>({ query: ({ id, contact }) => del(`/sequences/${id}/people/${contact}`), invalidatesTags: ["Sequence"] }),

    search: b.query<T.Hits, string>({ query: (q) => get("/search", { q }), providesTags: ["Deal", "Contact", "Mail"] }),
    notices: b.query<T.Notice[], void>({ query: () => "/notices", providesTags: ["Notice"] }),
    seen: b.mutation<T.Done, void>({ query: () => post("/notices/read"), invalidatesTags: ["Notice"] }),
  }),
});

export const {
  useSamplesQuery,
  useEnterMutation,
  useLeaveMutation,
  useStartAgainMutation,
  useStartQuery,
  useFiguresQuery,
  usePromiseMutation,
  useContactsQuery,
  useContactQuery,
  useAddContactMutation,
  useSaveContactMutation,
  useFollowMutation,
  useLogContactMutation,
  useAccountsQuery,
  useAccountQuery,
  useDealsQuery,
  useDealQuery,
  useAddDealMutation,
  useChangeDealMutation,
  useMoveDealMutation,
  useSetPeopleMutation,
  useLogDealMutation,
  useAddQuoteMutation,
  useQuoteQuery,
  useSaveQuoteMutation,
  useQuoteStepMutation,
  usePaperQuery,
  useSignMutation,
  useMailQuery,
  useThreadQuery,
  useAddThreadMutation,
  useReplyMutation,
  useChangeThreadMutation,
  useEventsQuery,
  useAddEventMutation,
  useSaveEventMutation,
  useDropEventMutation,
  useTasksQuery,
  useAddTaskMutation,
  useChangeTaskMutation,
  useDropTaskMutation,
  useSequencesQuery,
  useSequenceQuery,
  useAddSequenceMutation,
  useSetFlowMutation,
  useEnrolMutation,
  useTakeOutMutation,
  useSearchQuery,
  useNoticesQuery,
  useSeenMutation,
} = api;

/** Listens as long as the app is open. Gives back how to stop. */
export function listen(dispatch: (a: ReturnType<typeof api.util.invalidateTags>) => unknown, go: (link: string) => void) {
  const line = new EventSource("/api/live");
  const again = () => dispatch(api.util.invalidateTags([...NEWS]));
  let lost = false;
  line.onopen = () => {
    if (lost) again(); // something may have happened while the line was cut
    lost = false;
  };
  line.onerror = () => void (lost = true);
  line.addEventListener("missed", again);
  line.onmessage = ({ data }) => {
    const n = JSON.parse(data as string) as T.News;
    dispatch(api.util.invalidateTags(n.tags));
    if (n.title) toast(n.title, { description: n.text, ...(n.link && { action: { label: "Open", onClick: () => go(n.link!) } }) });
  };
  return () => line.close();
}
