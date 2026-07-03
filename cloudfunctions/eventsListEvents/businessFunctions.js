"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/cloudfunctions/businessFunctions.ts
var businessFunctions_exports = {};
__export(businessFunctions_exports, {
  createAssetsListAssetsMain: () => createAssetsListAssetsMain,
  createAssetsSaveAssetMain: () => createAssetsSaveAssetMain,
  createBalancesGetSummaryMain: () => createBalancesGetSummaryMain,
  createBalancesRebuildBalanceMain: () => createBalancesRebuildBalanceMain,
  createChildrenSaveChildMain: () => createChildrenSaveChildMain,
  createEventsCreateAdjustmentMain: () => createEventsCreateAdjustmentMain,
  createEventsCreateEventMain: () => createEventsCreateEventMain,
  createEventsListEventsMain: () => createEventsListEventsMain,
  createFamilyCreateFamilyMain: () => createFamilyCreateFamilyMain,
  createFamilyGetCurrentContextMain: () => createFamilyGetCurrentContextMain,
  createReasonsListReasonsMain: () => createReasonsListReasonsMain,
  createReasonsSaveReasonMain: () => createReasonsSaveReasonMain,
  createStatsGetTrendMain: () => createStatsGetTrendMain
});
module.exports = __toCommonJS(businessFunctions_exports);

// src/domain/events.ts
var EventRuleError = class extends Error {
  code;
  constructor(code) {
    super(code);
    this.name = "EventRuleError";
    this.code = code;
  }
};
function assertPositiveAmount(amount) {
  if (amount <= 0) {
    throw new EventRuleError("INVALID_AMOUNT");
  }
}
function calculateEventDelta(input) {
  assertPositiveAmount(input.amount);
  if (input.eventType === "reward") {
    return input.amount;
  }
  if (input.eventType === "adjustment") {
    return calculateDirectedDelta(input.direction, input.amount);
  }
  return -input.amount;
}
function assertCanConsume(input) {
  assertPositiveAmount(input.amount);
  if (input.currentBalance < input.amount) {
    throw new EventRuleError("INSUFFICIENT_BALANCE");
  }
}
function buildAdjustmentInput(input) {
  assertPositiveAmount(input.amount);
  assertAdjustmentNote(input.note);
  return {
    familyId: input.originalEvent.familyId,
    childId: input.originalEvent.childId,
    assetTypeId: input.originalEvent.assetTypeId,
    eventType: "adjustment",
    direction: reverseDirection(input.originalEvent.direction),
    amount: input.amount,
    relatedEventId: input.originalEvent.id,
    note: input.note
  };
}
function calculateDirectedDelta(direction, amount) {
  if (direction === "increase") {
    return amount;
  }
  return -amount;
}
function reverseDirection(direction) {
  if (direction === "increase") {
    return "decrease";
  }
  return "increase";
}
function assertAdjustmentNote(note) {
  if (note.trim().length === 0) {
    throw new EventRuleError("ADJUSTMENT_NOTE_REQUIRED");
  }
}

// src/server/family.ts
var ServerError = class extends Error {
  code;
  constructor(code) {
    super(code);
    this.name = "ServerError";
    this.code = code;
  }
};
function createFamilyService(options) {
  return {
    async createFamily(input) {
      const createdAt = options.now();
      const family = await options.repository.createFamily({
        name: input.name,
        createdBy: input.userId,
        createdAt,
        updatedAt: createdAt
      });
      await options.repository.createMember({
        familyId: family.id,
        userId: input.userId,
        role: "admin",
        status: "active",
        createdAt
      });
      const asset = await options.repository.createAsset({
        familyId: family.id,
        code: "star",
        name: "\u661F\u661F",
        icon: "star",
        sortOrder: 1,
        status: "active",
        createdAt,
        updatedAt: createdAt
      });
      await Promise.all(createDefaultReasons(family.id, asset.id, createdAt).map((reason) => options.repository.createReason(reason)));
      return family;
    }
  };
}
async function assertFamilyMember(input) {
  const member = await input.repository.findActiveMember(input.familyId, input.userId);
  if (!member) {
    throw new ServerError("FORBIDDEN");
  }
}
function createDefaultReasons(familyId, assetTypeId, createdAt) {
  return [
    createDefaultReason({ familyId, assetTypeId, eventType: "reward", name: "\u4E3B\u52A8\u5B8C\u6210\u4F5C\u4E1A", sortOrder: 1, createdAt }),
    createDefaultReason({ familyId, assetTypeId, eventType: "penalty", name: "\u6CA1\u6709\u6309\u65F6\u5B8C\u6210\u4EFB\u52A1", sortOrder: 2, createdAt }),
    createDefaultReason({ familyId, assetTypeId, eventType: "consume", name: "\u5151\u6362\u5956\u52B1", sortOrder: 3, createdAt })
  ];
}
function createDefaultReason(input) {
  return {
    familyId: input.familyId,
    assetTypeId: input.assetTypeId,
    eventType: input.eventType,
    name: input.name,
    defaultAmount: 1,
    sortOrder: input.sortOrder,
    status: "active",
    createdAt: input.createdAt,
    updatedAt: input.createdAt
  };
}

// src/server/assets.ts
function createAssetService(options) {
  return {
    async listAssets(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      return options.repository.listAssets(input.familyId);
    },
    async saveAsset(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      await assertUniqueAssetCode(options.repository, input);
      const now = options.now();
      return options.repository.saveAsset({
        familyId: input.familyId,
        assetTypeId: input.assetTypeId,
        code: input.code,
        name: input.name,
        icon: input.icon,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: now,
        updatedAt: now
      });
    }
  };
}
function createListAssetsHandler(service) {
  return (request) => {
    return service.listAssets({ userId: request.userId, familyId: request.input.familyId });
  };
}
function createSaveAssetHandler(service) {
  return (request) => {
    return service.saveAsset({
      userId: request.userId,
      familyId: request.input.familyId,
      assetTypeId: request.input.assetTypeId,
      code: request.input.code,
      name: request.input.name,
      icon: request.input.icon,
      sortOrder: request.input.sortOrder,
      status: request.input.status
    });
  };
}
async function assertUniqueAssetCode(repository, input) {
  const existing = await repository.findByCode(input.familyId, input.code);
  if (existing && existing.id !== input.assetTypeId) {
    throw new ServerError("VALIDATION_ERROR");
  }
}

// src/server/balances.ts
function createBalanceService(options) {
  return {
    async getSummary(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const child = await options.repository.findActiveChild(input.familyId, input.childId);
      if (!child) {
        return createEmptySummary(null);
      }
      const assets = await options.repository.listAssets(input.familyId);
      if (assets.length === 0) {
        return { ...createEmptySummary(child), assets };
      }
      const balances = await options.repository.listBalances(input.familyId, child.id);
      const events = await options.repository.listEventsForDay(input.familyId, child.id, formatDay(options.now()));
      return {
        child,
        assets,
        balances,
        totals: aggregateTotals(events)
      };
    },
    async rebuildBalance(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const events = await options.repository.listEventsForBalance(input.familyId, input.childId, input.assetTypeId);
      const rebuiltBalance = calculateBalance(events);
      return options.repository.updateBalance({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        balance: rebuiltBalance,
        updatedAt: options.now()
      });
    }
  };
}
function createBalanceRebuildHandler(service) {
  return (request) => {
    return service.rebuildBalance({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId
    });
  };
}
function createBalanceSummaryHandler(service) {
  return (request) => {
    return service.getSummary({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId
    });
  };
}
function createEmptySummary(child) {
  return {
    child,
    assets: [],
    balances: [],
    totals: createEmptyTotals()
  };
}
function createEmptyTotals() {
  return {
    rewardAmount: 0,
    penaltyAmount: 0,
    consumeAmount: 0,
    adjustmentAmount: 0
  };
}
function aggregateTotals(events) {
  return events.reduce((totals, event) => addEventTotal(totals, event), createEmptyTotals());
}
function calculateBalance(events) {
  return sortEventsByCreatedAt(events).reduce((balance, event) => {
    return balance + calculateEventDelta({ eventType: event.eventType, direction: event.direction, amount: event.amount });
  }, 0);
}
function sortEventsByCreatedAt(events) {
  return [...events].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
}
function addEventTotal(totals, event) {
  return {
    ...totals,
    [getTotalKey(event.eventType)]: totals[getTotalKey(event.eventType)] + event.amount
  };
}
function getTotalKey(eventType) {
  if (eventType === "reward") {
    return "rewardAmount";
  }
  if (eventType === "penalty") {
    return "penaltyAmount";
  }
  if (eventType === "consume") {
    return "consumeAmount";
  }
  return "adjustmentAmount";
}
function formatDay(date) {
  return date.toISOString().slice(0, 10);
}

// src/server/children.ts
function createChildService(options) {
  return {
    async saveChild(input) {
      const name = input.name.trim();
      if (!name) {
        throw new ServerError("VALIDATION_ERROR");
      }
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const now = options.now();
      return options.repository.saveChild({
        familyId: input.familyId,
        childId: input.childId,
        name,
        avatar: input.avatar,
        status: input.status,
        createdAt: now,
        updatedAt: now
      });
    }
  };
}
function createSaveChildHandler(service) {
  return (request) => {
    return service.saveChild({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      name: request.input.name,
      avatar: request.input.avatar,
      status: request.input.status
    });
  };
}

// src/server/events.ts
function createEventService(options) {
  return {
    async createEvent(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const records = assertEventRecords({
        child: await options.repository.findChild(input.familyId, input.childId),
        asset: await options.repository.findAsset(input.familyId, input.assetTypeId),
        reason: await options.repository.findReason(input.familyId, input.reasonCodeId),
        input
      });
      const balance = await options.repository.findBalance(input.familyId, input.childId, input.assetTypeId);
      const currentBalance = balance?.balance ?? 0;
      if (input.eventType === "consume") {
        assertCanConsume({ currentBalance, amount: input.amount });
      }
      const delta = calculateEventDelta({ eventType: input.eventType, amount: input.amount });
      const now = options.now();
      const event = await options.repository.createEvent({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        assetSnapshot: createAssetSnapshot(records.asset),
        eventType: input.eventType,
        direction: createDirection(delta),
        amount: input.amount,
        reasonCodeId: input.reasonCodeId,
        reasonSnapshot: createReasonSnapshot(records.reason),
        note: input.note,
        createdBy: input.userId,
        createdAt: now
      });
      const updatedBalance = await options.repository.updateBalance({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        balance: currentBalance + delta,
        updatedAt: now
      });
      return { event, balance: updatedBalance };
    },
    async createAdjustment(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const originalEvent = await options.repository.findEvent(input.familyId, input.relatedEventId);
      if (!originalEvent) {
        throw new ServerError("VALIDATION_ERROR");
      }
      const adjustmentInput = buildAdjustmentInput({ originalEvent, amount: input.amount, note: input.note });
      const balance = await options.repository.findBalance(input.familyId, adjustmentInput.childId, adjustmentInput.assetTypeId);
      const currentBalance = balance?.balance ?? 0;
      const delta = calculateEventDelta({
        eventType: adjustmentInput.eventType,
        direction: adjustmentInput.direction,
        amount: adjustmentInput.amount
      });
      const now = options.now();
      const event = await options.repository.createEvent({
        familyId: adjustmentInput.familyId,
        childId: adjustmentInput.childId,
        assetTypeId: adjustmentInput.assetTypeId,
        assetSnapshot: originalEvent.assetSnapshot,
        eventType: adjustmentInput.eventType,
        direction: adjustmentInput.direction,
        amount: adjustmentInput.amount,
        reasonCodeId: originalEvent.reasonCodeId,
        reasonSnapshot: originalEvent.reasonSnapshot,
        note: adjustmentInput.note,
        relatedEventId: adjustmentInput.relatedEventId,
        createdBy: input.userId,
        createdAt: now
      });
      const updatedBalance = await options.repository.updateBalance({
        familyId: input.familyId,
        childId: adjustmentInput.childId,
        assetTypeId: adjustmentInput.assetTypeId,
        balance: currentBalance + delta,
        updatedAt: now
      });
      return { event, balance: updatedBalance };
    },
    async listEvents(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const events = await options.repository.listEvents({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        startDate: input.startDate,
        endDate: input.endDate
      });
      const sortedEvents = [...events].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
      const startIndex = (input.page - 1) * input.pageSize;
      return {
        items: sortedEvents.slice(startIndex, startIndex + input.pageSize),
        total: sortedEvents.length,
        page: input.page,
        pageSize: input.pageSize
      };
    }
  };
}
function createCreateAdjustmentHandler(service) {
  return (request) => {
    return service.createAdjustment({
      userId: request.userId,
      familyId: request.input.familyId,
      relatedEventId: request.input.relatedEventId,
      amount: request.input.amount,
      note: request.input.note
    });
  };
}
function createListEventsHandler(service) {
  return (request) => {
    return service.listEvents({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      startDate: request.input.startDate,
      endDate: request.input.endDate,
      page: request.input.page,
      pageSize: request.input.pageSize
    });
  };
}
function createCreateEventHandler(service) {
  return (request) => {
    return service.createEvent({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      reasonCodeId: request.input.reasonCodeId,
      amount: request.input.amount,
      note: request.input.note
    });
  };
}
function assertEventRecords(recordInput) {
  if (!recordInput.child || !recordInput.asset || !recordInput.reason) {
    throw new ServerError("VALIDATION_ERROR");
  }
  if (recordInput.reason.assetTypeId !== recordInput.input.assetTypeId || recordInput.reason.eventType !== recordInput.input.eventType) {
    throw new ServerError("VALIDATION_ERROR");
  }
  return recordInput;
}
function createAssetSnapshot(asset) {
  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    icon: asset.icon
  };
}
function createReasonSnapshot(reason) {
  return {
    id: reason.id,
    eventType: reason.eventType,
    name: reason.name
  };
}
function createDirection(delta) {
  if (delta > 0) {
    return "increase";
  }
  return "decrease";
}

// src/server/familyHandler.ts
function createCreateFamilyHandler(service) {
  return (request) => {
    return service.createFamily({
      userId: request.userId,
      name: request.input.name
    });
  };
}

// src/server/reasons.ts
function createReasonService(options) {
  return {
    async listReasons(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      return options.repository.listReasons({
        familyId: input.familyId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        status: input.status
      });
    },
    async saveReason(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      const now = options.now();
      return options.repository.saveReason({
        familyId: input.familyId,
        reasonCodeId: input.reasonCodeId,
        assetTypeId: input.assetTypeId,
        eventType: input.eventType,
        name: input.name,
        defaultAmount: input.defaultAmount ?? 1,
        sortOrder: input.sortOrder,
        status: input.status,
        createdAt: now,
        updatedAt: now
      });
    }
  };
}
function createListReasonsHandler(service) {
  return (request) => {
    return service.listReasons({
      userId: request.userId,
      familyId: request.input.familyId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      status: request.input.status
    });
  };
}
function createSaveReasonHandler(service) {
  return (request) => {
    return service.saveReason({
      userId: request.userId,
      familyId: request.input.familyId,
      reasonCodeId: request.input.reasonCodeId,
      assetTypeId: request.input.assetTypeId,
      eventType: request.input.eventType,
      name: request.input.name,
      defaultAmount: request.input.defaultAmount,
      sortOrder: request.input.sortOrder,
      status: request.input.status
    });
  };
}

// src/server/stats.ts
var StatsRuleError = class extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
  code;
};
function createStatsService(options) {
  return {
    async getTrend(input) {
      await assertFamilyMember({ repository: options.repository, userId: input.userId, familyId: input.familyId });
      assertTrendRange(input.startDate, input.endDate);
      const events = await options.repository.listTrendEvents({
        familyId: input.familyId,
        childId: input.childId,
        assetTypeId: input.assetTypeId,
        startDate: input.startDate,
        endDate: input.endDate
      });
      return createTrendResult(events);
    }
  };
}
function createTrendHandler(service) {
  return (request) => {
    return service.getTrend({
      userId: request.userId,
      familyId: request.input.familyId,
      childId: request.input.childId,
      assetTypeId: request.input.assetTypeId,
      startDate: request.input.startDate,
      endDate: request.input.endDate
    });
  };
}
function assertTrendRange(startDate, endDate) {
  const start = parseDate(startDate);
  const maxEnd = new Date(start);
  maxEnd.setMonth(maxEnd.getMonth() + 3);
  if (parseDate(endDate) > maxEnd) {
    throw new StatsRuleError("TREND_RANGE_TOO_LONG");
  }
}
function createTrendResult(events) {
  const sortedEvents = sortEventsByCreatedAt2(events);
  const points = createTrendPoints(sortedEvents);
  return {
    points,
    totals: createTrendTotals(points)
  };
}
function createTrendPoints(events) {
  let balance = 0;
  const pointsByDate = /* @__PURE__ */ new Map();
  for (const event of events) {
    const date = formatDate(event.createdAt);
    const point = pointsByDate.get(date) ?? createEmptyPoint(date, balance);
    balance += calculateEventDelta({ eventType: event.eventType, direction: event.direction, amount: event.amount });
    point.balance = balance;
    point[getTotalKey2(event.eventType)] += event.amount;
    pointsByDate.set(date, point);
  }
  return Array.from(pointsByDate.values());
}
function createTrendTotals(points) {
  return points.reduce(
    (totals, point) => {
      return {
        rewardAmount: totals.rewardAmount + point.rewardAmount,
        penaltyAmount: totals.penaltyAmount + point.penaltyAmount,
        consumeAmount: totals.consumeAmount + point.consumeAmount,
        adjustmentAmount: totals.adjustmentAmount + point.adjustmentAmount,
        netChange: point.balance
      };
    },
    { rewardAmount: 0, penaltyAmount: 0, consumeAmount: 0, adjustmentAmount: 0, netChange: 0 }
  );
}
function createEmptyPoint(date, balance) {
  return {
    date,
    balance,
    rewardAmount: 0,
    penaltyAmount: 0,
    consumeAmount: 0,
    adjustmentAmount: 0
  };
}
function getTotalKey2(eventType) {
  if (eventType === "reward") {
    return "rewardAmount";
  }
  if (eventType === "penalty") {
    return "penaltyAmount";
  }
  if (eventType === "consume") {
    return "consumeAmount";
  }
  return "adjustmentAmount";
}
function sortEventsByCreatedAt2(events) {
  return [...events].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
}
function parseDate(date) {
  return /* @__PURE__ */ new Date(`${date}T00:00:00.000Z`);
}
function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

// src/cloudfunctions/businessFunctions.ts
function createFamilyGetCurrentContextMain(options) {
  return createBusinessMain(options, (repository) => async (request) => {
    const user = await repository.findUserByOpenId(getLoginIdentity(options.getCloudBaseContext()));
    if (!user) {
      throw { code: "UNAUTHENTICATED", message: "UNAUTHENTICATED" };
    }
    return repository.getCurrentContext(user);
  });
}
function createFamilyCreateFamilyMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createFamilyService({ repository, now: options.now });
    const handler = createCreateFamilyHandler(service);
    return (request) => handler({ userId: request.userId, input: { name: request.name } });
  });
}
function createChildrenSaveChildMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createChildService({ repository, now: options.now });
    const handler = createSaveChildHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createAssetsListAssetsMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createAssetService({ repository, now: options.now });
    const handler = createListAssetsHandler(service);
    return (request) => handler({ userId: request.userId, input: { familyId: request.familyId } });
  });
}
function createAssetsSaveAssetMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createAssetService({ repository, now: options.now });
    const handler = createSaveAssetHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createReasonsListReasonsMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createReasonService({ repository, now: options.now });
    const handler = createListReasonsHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createReasonsSaveReasonMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createReasonService({ repository, now: options.now });
    const handler = createSaveReasonHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createEventsCreateEventMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createCreateEventHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createEventsCreateAdjustmentMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createCreateAdjustmentHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createEventsListEventsMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createEventService({ repository, now: options.now });
    const handler = createListEventsHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createBalancesGetSummaryMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createBalanceService({ repository, now: options.now });
    const handler = createBalanceSummaryHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createBalancesRebuildBalanceMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createBalanceService({ repository, now: options.now });
    const handler = createBalanceRebuildHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createStatsGetTrendMain(options) {
  return createBusinessMain(options, (repository) => {
    const service = createStatsService({ repository });
    const handler = createTrendHandler(service);
    return (request) => handler({ userId: request.userId, input: request });
  });
}
function createBusinessMain(options, createHandler) {
  const repository = createRepository(options.db);
  const handler = createHandler(repository, options);
  return async (event) => {
    try {
      const user = await repository.findUserByOpenId(getLoginIdentity(options.getCloudBaseContext()));
      if (!user) {
        throw { code: "UNAUTHENTICATED", message: "UNAUTHENTICATED" };
      }
      return await handler({ ...event, userId: user.id });
    } catch (error) {
      throw toCloudFunctionError(error);
    }
  };
}
function createRepository(db) {
  if (db.collections) {
    return new MemoryBusinessRepository(db.collections);
  }
  return new CloudBaseBusinessRepository(db);
}
function getLoginIdentity(context) {
  const parsedContext = context.environment ?? context.environ ?? context;
  const loginIdentity = parsedContext.TCB_UUID ?? parsedContext.TCB_CUSTOM_USER_ID ?? parsedContext.WX_OPENID ?? parsedContext.uid ?? parsedContext.openId ?? parsedContext.OPENID ?? parsedContext.FROM_OPENID;
  if (!loginIdentity) {
    throw { code: "UNAUTHENTICATED", message: "UNAUTHENTICATED" };
  }
  return loginIdentity;
}
function toCloudFunctionError(error) {
  if (error instanceof ServerError || error instanceof EventRuleError || error instanceof StatsRuleError) {
    return { code: error.code, message: error.message };
  }
  return error;
}
var BusinessRepository = class {
};
var MemoryBusinessRepository = class extends BusinessRepository {
  constructor(collections) {
    super();
    this.collections = collections;
  }
  collections;
  async findUserByOpenId(openId) {
    return toUser(this.collections.users.find((user) => user.openId === openId) ?? null);
  }
  async getCurrentContext(user) {
    const family = toFamily(this.collections.families.find((item) => getRecordId(item) === user.defaultFamilyId) ?? null);
    const child = toChild(this.collections.children.find((item) => item.familyId === user.defaultFamilyId && item.status === "active") ?? null);
    const assets = this.collections.asset_types.filter((item) => item.familyId === user.defaultFamilyId).map(toAssetType);
    const balances = child ? this.collections.balances.filter((item) => item.familyId === user.defaultFamilyId && item.childId === child.id).map(toBalance) : [];
    return { user, family, child, assets, balances };
  }
  async createFamily(input) {
    const family = { id: `family-${this.collections.families.length + 1}`, _id: `family-${this.collections.families.length + 1}`, ...input };
    this.collections.families.push(family);
    return toFamily(family);
  }
  async createMember(input) {
    const member = { id: `member-${this.collections.family_members.length + 1}`, _id: `member-${this.collections.family_members.length + 1}`, ...input };
    this.collections.family_members.push(member);
    return toFamilyMember(member);
  }
  async createAsset(input) {
    const asset = { id: `asset-${this.collections.asset_types.length + 1}`, _id: `asset-${this.collections.asset_types.length + 1}`, ...input };
    this.collections.asset_types.push(asset);
    return toAssetType(asset);
  }
  async createReason(input) {
    const reason = { id: `reason-${this.collections.reason_codes.length + 1}`, _id: `reason-${this.collections.reason_codes.length + 1}`, ...input };
    this.collections.reason_codes.push(reason);
    return toReasonCode(reason);
  }
  async findActiveMember(familyId, userId) {
    return toFamilyMember(this.collections.family_members.find((member) => member.familyId === familyId && member.userId === userId && member.status === "active") ?? null);
  }
  async saveChild(input) {
    const existing = input.childId ? this.collections.children.find((child2) => getRecordId(child2) === input.childId && child2.familyId === input.familyId) : void 0;
    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toChild(existing);
    }
    const child = { id: `child-${this.collections.children.length + 1}`, _id: `child-${this.collections.children.length + 1}`, ...input };
    this.collections.children.push(child);
    return toChild(child);
  }
  async listAssets(familyId) {
    return this.collections.asset_types.filter((asset) => asset.familyId === familyId).map(toAssetType);
  }
  async findByCode(familyId, code) {
    return toAssetTypeOrNull(this.collections.asset_types.find((asset) => asset.familyId === familyId && asset.code === code) ?? null);
  }
  async saveAsset(input) {
    const existing = input.assetTypeId ? this.collections.asset_types.find((asset2) => getRecordId(asset2) === input.assetTypeId && asset2.familyId === input.familyId) : void 0;
    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toAssetType(existing);
    }
    const asset = { id: `asset-${this.collections.asset_types.length + 1}`, _id: `asset-${this.collections.asset_types.length + 1}`, ...input };
    this.collections.asset_types.push(asset);
    return toAssetType(asset);
  }
  async listReasons(query) {
    return this.collections.reason_codes.filter((reason) => matchesReason(reason, query)).map(toReasonCode);
  }
  async saveReason(input) {
    const existing = input.reasonCodeId ? this.collections.reason_codes.find((reason2) => getRecordId(reason2) === input.reasonCodeId && reason2.familyId === input.familyId) : void 0;
    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toReasonCode(existing);
    }
    const reason = { id: `reason-${this.collections.reason_codes.length + 1}`, _id: `reason-${this.collections.reason_codes.length + 1}`, ...input };
    this.collections.reason_codes.push(reason);
    return toReasonCode(reason);
  }
  async findChild(familyId, childId) {
    return toChild(this.collections.children.find((child) => child.familyId === familyId && getRecordId(child) === childId && child.status === "active") ?? null);
  }
  async findAsset(familyId, assetTypeId) {
    return toAssetTypeOrNull(this.collections.asset_types.find((asset) => asset.familyId === familyId && getRecordId(asset) === assetTypeId && asset.status === "active") ?? null);
  }
  async findReason(familyId, reasonCodeId) {
    return toReasonCodeOrNull(this.collections.reason_codes.find((reason) => reason.familyId === familyId && getRecordId(reason) === reasonCodeId && reason.status === "active") ?? null);
  }
  async findBalance(familyId, childId, assetTypeId) {
    return toBalanceOrNull(this.collections.balances.find((balance) => isSameBalance(balance, familyId, childId, assetTypeId)) ?? null);
  }
  async findEvent(familyId, eventId) {
    return toEventLog(this.collections.event_logs.find((event) => event.familyId === familyId && getRecordId(event) === eventId) ?? null);
  }
  async listEvents(query) {
    return this.collections.event_logs.filter((event) => matchesEvent(event, query)).map(toEventLog).filter(isPresent);
  }
  async createEvent(input) {
    const event = { id: `event-${this.collections.event_logs.length + 1}`, _id: `event-${this.collections.event_logs.length + 1}`, ...input };
    this.collections.event_logs.push(event);
    return toEventLog(event);
  }
  async updateBalance(input) {
    const existing = this.collections.balances.find((balance2) => isSameBalance(balance2, input.familyId, input.childId, input.assetTypeId));
    if (existing) {
      Object.assign(existing, input, { id: getRecordId(existing) });
      return toBalance(existing);
    }
    const balance = { id: `balance-${this.collections.balances.length + 1}`, _id: `balance-${this.collections.balances.length + 1}`, ...input };
    this.collections.balances.push(balance);
    return toBalance(balance);
  }
  async findActiveChild(familyId, childId) {
    return toChild(this.collections.children.find((child) => child.familyId === familyId && child.status === "active" && (!childId || getRecordId(child) === childId)) ?? null);
  }
  async listBalances(familyId, childId) {
    return this.collections.balances.filter((balance) => balance.familyId === familyId && balance.childId === childId).map(toBalance);
  }
  async listEventsForDay(familyId, childId, day) {
    return this.collections.event_logs.filter((event) => event.familyId === familyId && event.childId === childId && toDate(event.createdAt).toISOString().startsWith(day)).map(toEventLog).filter(isPresent);
  }
  async listEventsForBalance(familyId, childId, assetTypeId) {
    return this.collections.event_logs.filter((event) => isSameEventTarget(event, familyId, childId, assetTypeId)).map(toEventLog).filter(isPresent);
  }
  async listTrendEvents(query) {
    return this.collections.event_logs.filter((event) => matchesTrendEvent(event, query)).map(toEventLog).filter(isPresent);
  }
};
var CloudBaseBusinessRepository = class extends BusinessRepository {
  constructor(db) {
    super();
    this.db = db;
  }
  db;
  async findUserByOpenId(openId) {
    const { data } = await this.collection("users").where({ openId }).get();
    return toUser(data[0] ?? null);
  }
  async getCurrentContext(user) {
    const [family, child, assets] = await Promise.all([
      this.findFamily(user.defaultFamilyId),
      this.findActiveChild(user.defaultFamilyId),
      this.listAssets(user.defaultFamilyId)
    ]);
    const balances = child ? await this.listBalances(user.defaultFamilyId, child.id) : [];
    return { user, family, child, assets, balances };
  }
  async createFamily(input) {
    return this.addWithId("families", input, toFamily);
  }
  async createMember(input) {
    return this.addWithId("family_members", input, toFamilyMember);
  }
  async createAsset(input) {
    return this.addWithId("asset_types", input, toAssetTypeOrNull);
  }
  async createReason(input) {
    return this.addWithId("reason_codes", input, toReasonCodeOrNull);
  }
  async findActiveMember(familyId, userId) {
    const { data } = await this.collection("family_members").where({ familyId, userId, status: "active" }).get();
    return toFamilyMember(data[0] ?? null);
  }
  async saveChild(input) {
    return this.saveWithOptionalId("children", input.childId, input.familyId, { ...input }, toChild);
  }
  async listAssets(familyId) {
    const { data } = await this.collection("asset_types").where({ familyId }).get();
    return data.map(toAssetType);
  }
  async findByCode(familyId, code) {
    const { data } = await this.collection("asset_types").where({ familyId, code }).get();
    return toAssetTypeOrNull(data[0] ?? null);
  }
  async saveAsset(input) {
    return this.saveWithOptionalId("asset_types", input.assetTypeId, input.familyId, { ...input }, toAssetTypeOrNull);
  }
  async listReasons(query) {
    const { data } = await this.collection("reason_codes").where(compactQuery({ ...query })).get();
    return data.map(toReasonCode);
  }
  async saveReason(input) {
    return this.saveWithOptionalId("reason_codes", input.reasonCodeId, input.familyId, { ...input }, toReasonCodeOrNull);
  }
  async findChild(familyId, childId) {
    const { data } = await this.collection("children").where({ familyId, id: childId, status: "active" }).get();
    return toChild(data[0] ?? null);
  }
  async findAsset(familyId, assetTypeId) {
    const { data } = await this.collection("asset_types").where({ familyId, id: assetTypeId, status: "active" }).get();
    return toAssetTypeOrNull(data[0] ?? null);
  }
  async findReason(familyId, reasonCodeId) {
    const { data } = await this.collection("reason_codes").where({ familyId, id: reasonCodeId, status: "active" }).get();
    return toReasonCodeOrNull(data[0] ?? null);
  }
  async findBalance(familyId, childId, assetTypeId) {
    const { data } = await this.collection("balances").where({ familyId, childId, assetTypeId }).get();
    return toBalanceOrNull(data[0] ?? null);
  }
  async findEvent(familyId, eventId) {
    const { data } = await this.collection("event_logs").where({ familyId, id: eventId }).get();
    return toEventLog(data[0] ?? null);
  }
  async listEvents(query) {
    const { data } = await this.collection("event_logs").where({ familyId: query.familyId }).get();
    return data.filter((event) => matchesEvent(event, query)).map(toEventLog).filter(isPresent);
  }
  async createEvent(input) {
    return this.addWithId("event_logs", input, toEventLog);
  }
  async updateBalance(input) {
    const existing = await this.findBalance(input.familyId, input.childId, input.assetTypeId);
    if (existing) {
      await this.collection("balances").doc(existing.id).update({ ...input, id: existing.id });
      return { ...input, id: existing.id };
    }
    return this.addWithId("balances", input, toBalanceOrNull);
  }
  async findActiveChild(familyId, childId) {
    const { data } = await this.collection("children").where(compactQuery({ familyId, id: childId, status: "active" })).get();
    return toChild(data[0] ?? null);
  }
  async listBalances(familyId, childId) {
    const { data } = await this.collection("balances").where({ familyId, childId }).get();
    return data.map(toBalance);
  }
  async listEventsForDay(familyId, childId, day) {
    const { data } = await this.collection("event_logs").where({ familyId, childId }).get();
    return data.filter((event) => toDate(event.createdAt).toISOString().startsWith(day)).map(toEventLog).filter(isPresent);
  }
  async listEventsForBalance(familyId, childId, assetTypeId) {
    const { data } = await this.collection("event_logs").where({ familyId, childId, assetTypeId }).get();
    return data.map(toEventLog).filter(isPresent);
  }
  async listTrendEvents(query) {
    const { data } = await this.collection("event_logs").where({ familyId: query.familyId, childId: query.childId, assetTypeId: query.assetTypeId }).get();
    return data.filter((event) => matchesTrendEvent(event, query)).map(toEventLog).filter(isPresent);
  }
  async findFamily(familyId) {
    const { data } = await this.collection("families").where({ id: familyId }).get();
    return toFamily(data[0] ?? null);
  }
  collection(name) {
    if (!this.db.collection) {
      throw new Error("CLOUDBASE_DB_NOT_CONFIGURED");
    }
    return this.db.collection(name);
  }
  async addWithId(collectionName, input, map) {
    const collection = this.collection(collectionName);
    const created = await collection.add(input);
    const id = created.id ?? created._id;
    if (!id) {
      throw new Error("DOCUMENT_CREATE_FAILED");
    }
    await collection.doc(id).update({ id });
    const result = map({ id, _id: id, ...input });
    if (!result) {
      throw new Error("DOCUMENT_MAP_FAILED");
    }
    return result;
  }
  async saveWithOptionalId(collectionName, recordId, familyId, input, map) {
    if (recordId) {
      await this.collection(collectionName).doc(recordId).update({ ...input, id: recordId });
      const result = map({ ...input, id: recordId, _id: recordId });
      if (!result) {
        throw new Error("DOCUMENT_MAP_FAILED");
      }
      return result;
    }
    return this.addWithId(collectionName, { ...input, familyId }, map);
  }
};
function compactQuery(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== void 0));
}
function matchesReason(reason, query) {
  return reason.familyId === query.familyId && (!query.assetTypeId || reason.assetTypeId === query.assetTypeId) && (!query.eventType || reason.eventType === query.eventType) && (!query.status || reason.status === query.status);
}
function matchesEvent(event, query) {
  const eventDate = toDate(event.createdAt).toISOString().slice(0, 10);
  return event.familyId === query.familyId && (!query.childId || event.childId === query.childId) && (!query.assetTypeId || event.assetTypeId === query.assetTypeId) && (!query.eventType || event.eventType === query.eventType) && (!query.startDate || eventDate >= query.startDate) && (!query.endDate || eventDate <= query.endDate);
}
function matchesTrendEvent(event, query) {
  const eventDate = toDate(event.createdAt).toISOString().slice(0, 10);
  return isSameEventTarget(event, query.familyId, query.childId, query.assetTypeId) && eventDate >= query.startDate && eventDate <= query.endDate;
}
function isSameEventTarget(event, familyId, childId, assetTypeId) {
  return event.familyId === familyId && event.childId === childId && event.assetTypeId === assetTypeId;
}
function isSameBalance(balance, familyId, childId, assetTypeId) {
  return balance.familyId === familyId && balance.childId === childId && balance.assetTypeId === assetTypeId;
}
function toUser(input) {
  if (!input) {
    return null;
  }
  return {
    id: input.id ?? input._id,
    openId: input.openId,
    nickname: input.nickname,
    avatarUrl: input.avatarUrl,
    defaultFamilyId: input.defaultFamilyId,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt)
  };
}
function toFamily(input) {
  if (!input) {
    return null;
  }
  return {
    id: input.id ?? input._id,
    name: input.name,
    createdBy: input.createdBy,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt)
  };
}
function toFamilyMember(input) {
  if (!input) {
    return null;
  }
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    userId: input.userId,
    role: input.role,
    status: input.status,
    createdAt: toDate(input.createdAt)
  };
}
function toChild(input) {
  if (!input) {
    return null;
  }
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    name: input.name,
    avatar: input.avatar,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt)
  };
}
function toAssetType(input) {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    code: input.code,
    name: input.name,
    icon: input.icon,
    sortOrder: input.sortOrder,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt)
  };
}
function toAssetTypeOrNull(input) {
  if (!input) {
    return null;
  }
  return toAssetType(input);
}
function toReasonCode(input) {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    assetTypeId: input.assetTypeId,
    eventType: input.eventType,
    name: input.name,
    defaultAmount: input.defaultAmount,
    sortOrder: input.sortOrder,
    status: input.status,
    createdAt: toDate(input.createdAt),
    updatedAt: toDate(input.updatedAt)
  };
}
function toReasonCodeOrNull(input) {
  if (!input) {
    return null;
  }
  return toReasonCode(input);
}
function toEventLog(input) {
  if (!input) {
    return null;
  }
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    childId: input.childId,
    assetTypeId: input.assetTypeId,
    assetSnapshot: input.assetSnapshot,
    eventType: input.eventType,
    direction: input.direction,
    amount: input.amount,
    reasonCodeId: input.reasonCodeId,
    reasonSnapshot: input.reasonSnapshot,
    note: input.note,
    relatedEventId: input.relatedEventId,
    createdBy: input.createdBy,
    createdAt: toDate(input.createdAt)
  };
}
function toBalance(input) {
  return {
    id: input.id ?? input._id,
    familyId: input.familyId,
    childId: input.childId,
    assetTypeId: input.assetTypeId,
    balance: input.balance,
    updatedAt: toDate(input.updatedAt)
  };
}
function toBalanceOrNull(input) {
  if (!input) {
    return null;
  }
  return toBalance(input);
}
function toDate(value) {
  if (value instanceof Date) {
    return value;
  }
  return new Date(value);
}
function getRecordId(input) {
  const id = input.id ?? input._id;
  if (!id) {
    throw new Error("DOCUMENT_ID_MISSING");
  }
  return id;
}
function isPresent(input) {
  return input !== null;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createAssetsListAssetsMain,
  createAssetsSaveAssetMain,
  createBalancesGetSummaryMain,
  createBalancesRebuildBalanceMain,
  createChildrenSaveChildMain,
  createEventsCreateAdjustmentMain,
  createEventsCreateEventMain,
  createEventsListEventsMain,
  createFamilyCreateFamilyMain,
  createFamilyGetCurrentContextMain,
  createReasonsListReasonsMain,
  createReasonsSaveReasonMain,
  createStatsGetTrendMain
});
