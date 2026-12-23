-- CreateTable
CREATE TABLE "Users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TankReadings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "levelPercent" REAL NOT NULL,
    "volumeLiters" REAL NOT NULL,
    "capacityL" REAL NOT NULL,
    "status" TEXT NOT NULL,
    "fillingState" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'DEMO',
    "deviceId" TEXT,
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TankReadings_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DeviceStatus" ("deviceId") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FlowReadings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "flowRateLpm" REAL NOT NULL,
    "flowDetected" BOOLEAN NOT NULL,
    "totalLiters" REAL NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'DEMO',
    "deviceId" TEXT,
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FlowReadings_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DeviceStatus" ("deviceId") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeakageEvents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "zone" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'INFO',
    "moisturePct" REAL,
    "description" TEXT NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" DATETIME,
    "source" TEXT NOT NULL DEFAULT 'DEMO',
    "deviceId" TEXT,
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeakageEvents_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DeviceStatus" ("deviceId") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MotorEvents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "action" TEXT NOT NULL,
    "motorState" TEXT NOT NULL,
    "triggeredBy" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "safetyBlocked" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT,
    "source" TEXT NOT NULL DEFAULT 'DEMO',
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MotorEvents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SystemAlerts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "soundKey" TEXT NOT NULL DEFAULT 'INFO',
    "zone" TEXT,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "acknowledgedAt" DATETIME,
    "acknowledgedBy" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "resolvedAt" DATETIME,
    "source" TEXT NOT NULL DEFAULT 'DEMO',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SystemAlerts_acknowledgedBy_fkey" FOREIGN KEY ("acknowledgedBy") REFERENCES "Users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NotificationSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "volume" REAL NOT NULL DEFAULT 0.7,
    "leakageSound" BOOLEAN NOT NULL DEFAULT true,
    "noFlowSound" BOOLEAN NOT NULL DEFAULT true,
    "lowTankSound" BOOLEAN NOT NULL DEFAULT true,
    "fullTankSound" BOOLEAN NOT NULL DEFAULT true,
    "motorShutdownSound" BOOLEAN NOT NULL DEFAULT true,
    "recoverySound" BOOLEAN NOT NULL DEFAULT true,
    "browserNotifications" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NotificationSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SystemSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "tankCapacityLiters" REAL NOT NULL DEFAULT 1000,
    "lowLevelThresholdPct" REAL NOT NULL DEFAULT 25,
    "highLevelThresholdPct" REAL NOT NULL DEFAULT 90,
    "minFlowThresholdLpm" REAL NOT NULL DEFAULT 0.8,
    "noFlowTimeoutSec" INTEGER NOT NULL DEFAULT 6,
    "autoSafetyShutdown" BOOLEAN NOT NULL DEFAULT true,
    "autoStopOnFullTank" BOOLEAN NOT NULL DEFAULT true,
    "dataSourceMode" TEXT NOT NULL DEFAULT 'DEMO',
    "simulationIntervalMs" INTEGER NOT NULL DEFAULT 2500,
    "simulationDefaultMode" TEXT NOT NULL DEFAULT 'NORMAL_FLOW',
    "hardwareApiKeyHint" TEXT NOT NULL DEFAULT 'Configured via server .env',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SimulationSessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenario" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "startedBy" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" DATETIME,
    "notes" TEXT,
    CONSTRAINT "SimulationSessions_startedBy_fkey" FOREIGN KEY ("startedBy") REFERENCES "Users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DeviceStatus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL,
    "deviceName" TEXT NOT NULL,
    "deviceType" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'DEMO',
    "connectivity" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "firmwareVersion" TEXT,
    "ipAddress" TEXT,
    "rssiDbm" INTEGER,
    "lastHeartbeatAt" DATETIME,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Users_email_key" ON "Users"("email");

-- CreateIndex
CREATE INDEX "TankReadings_recordedAt_idx" ON "TankReadings"("recordedAt");

-- CreateIndex
CREATE INDEX "TankReadings_source_idx" ON "TankReadings"("source");

-- CreateIndex
CREATE INDEX "FlowReadings_recordedAt_idx" ON "FlowReadings"("recordedAt");

-- CreateIndex
CREATE INDEX "FlowReadings_source_idx" ON "FlowReadings"("source");

-- CreateIndex
CREATE INDEX "LeakageEvents_zone_recordedAt_idx" ON "LeakageEvents"("zone", "recordedAt");

-- CreateIndex
CREATE INDEX "LeakageEvents_status_resolved_idx" ON "LeakageEvents"("status", "resolved");

-- CreateIndex
CREATE INDEX "MotorEvents_recordedAt_idx" ON "MotorEvents"("recordedAt");

-- CreateIndex
CREATE INDEX "MotorEvents_action_idx" ON "MotorEvents"("action");

-- CreateIndex
CREATE INDEX "SystemAlerts_createdAt_idx" ON "SystemAlerts"("createdAt");

-- CreateIndex
CREATE INDEX "SystemAlerts_active_acknowledged_idx" ON "SystemAlerts"("active", "acknowledged");

-- CreateIndex
CREATE INDEX "SystemAlerts_type_idx" ON "SystemAlerts"("type");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationSettings_userId_key" ON "NotificationSettings"("userId");

-- CreateIndex
CREATE INDEX "SimulationSessions_startedAt_idx" ON "SimulationSessions"("startedAt");

-- CreateIndex
CREATE INDEX "SimulationSessions_active_idx" ON "SimulationSessions"("active");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceStatus_deviceId_key" ON "DeviceStatus"("deviceId");
