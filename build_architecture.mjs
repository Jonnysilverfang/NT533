// NT533 — Low-Cost Multi-Region Disaster Recovery (Sydney -> Singapore) — type "network". NO hardcoded coords.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Diagram, group, grid, icon, subnet, phantom, renderTree } from "drawio-ai-kit";

const d = new Diagram("network");

const tree = phantom("root", "", { dir: "row", gap: 44, align: "center", header: 0, pad: 10 }, [
  grid("edge_dns", null, "Global Edge & DNS", { cols: 2, gap: 28, pad: 14 }, [
    icon("users", "users", "Users / Client"),
    icon("r53", "route_53", "Route 53 Failover\nPRIMARY / SECONDARY"),
  ]),
  group("aws_cloud", "group_aws_cloud_alt", "AWS Cloud — Multi-Region Backup & Restore DR", { dir: "col", gap: 36, pad: 18 }, [
    group("primary_region", "group_region", "Primary Region — Sydney (ap-southeast-2) [Active]", { dir: "row", gap: 28, pad: 16 }, [
      group("pri_vpc", "group_vpc", "Primary VPC 10.10.0.0/16 (2 AZ)", { dir: "col", gap: 16, pad: 12 }, [
        subnet("pri_pub_sub", "Public Subnets (2 AZ)", [
          icon("pri_igw", "internet_gateway", "Internet Gateway"),
          icon("pri_nat", "nat_gateway", "Single NAT GW"),
          icon("pri_alb", "application_load_balancer", "Primary ALB\nHTTP/HTTPS :80"),
        ], { dir: "row", gap: 20 }),
        subnet("pri_app_sub", "Private App Subnets (2 AZ)", [
          icon("pri_auth", "ecs_service", "ECS Fargate: auth\n:8080"),
          icon("pri_prod", "ecs_service", "ECS Fargate: product\n:8080"),
          icon("pri_order", "ecs_service", "ECS Fargate: order\n:8080"),
        ], { dir: "row", gap: 20 }),
        subnet("pri_db_sub", "Private DB Subnets (2 AZ)", [
          icon("pri_rds", "rds_instance", "RDS PostgreSQL 16\nprod-dr-primary-db\n(KMS + TLS)"),
        ], { dir: "row", gap: 20 }),
      ]),
      grid("pri_ops_grid", null, "Primary Replication & Detection", { cols: 3, gap: 16, pad: 14 }, [
        icon("pri_ecr", "ecr", "ECR Repos\n3 Services"),
        icon("pri_backup", "backup", "AWS Backup Plan\nEvery 6h -> SG"),
        icon("pri_secret", "secrets_manager", "DB Credentials\nReplicate -> SG"),
        icon("pri_probe", "lambda", "PrimaryHealthProbe\nEvery 1 min"),
        icon("pri_cw", "cloudwatch_2", "CloudWatch\n5 Alarms + OR Composite"),
        icon("pri_eb", "eventbridge", "EventBridge Forwarder\n+ SQS DLQ"),
      ]),
    ]),
    group("dr_region", "group_region", "DR Region — Singapore (ap-southeast-1) [Cold Standby]", { dir: "row", gap: 28, pad: 16 }, [
      group("dr_vpc", "group_vpc", "On-Demand DR VPC 10.20.0.0/16 (Created on Failure)", { dir: "col", gap: 16, pad: 12 }, [
        subnet("dr_pub_sub", "Public Subnets (2 AZ)", [
          icon("dr_nat", "nat_gateway", "Single NAT GW"),
          icon("dr_alb", "application_load_balancer", "DR ALB\nHealth Gate"),
        ], { dir: "row", gap: 20 }),
        subnet("dr_app_sub", "Private App Subnets (2 AZ)", [
          icon("dr_auth", "ecs_service", "ECS DR: auth\n0 -> 1"),
          icon("dr_prod", "ecs_service", "ECS DR: product\n0 -> 1"),
          icon("dr_order", "ecs_service", "ECS DR: order\n0 -> 1"),
        ], { dir: "row", gap: 20 }),
        subnet("dr_db_sub", "Private DB Subnets (2 AZ)", [
          icon("dr_rds", "rds_instance", "Restored RDS PG 16\nprod-dr-restored-db"),
        ], { dir: "row", gap: 20 }),
      ]),
      phantom("dr_right_col", "", { dir: "col", gap: 20, header: 0, pad: 0 }, [
        grid("dr_standby_grid", null, "Always-On Standby Storage & Secrets", { cols: 3, gap: 18, pad: 14 }, [
          icon("dr_s3", "s3", "S3 CFN Artifacts\nImmutable Releases"),
          icon("dr_kms", "key_management_service", "DR KMS Key\nBackup & SNS"),
          icon("dr_vault", "backup", "DR Backup Vault\nprod-dr-backup-vault"),
          icon("dr_ecr", "ecr", "ECR Replicated\n3 Services"),
          icon("dr_secret", "secrets_manager", "Secret Replica +\nDR Runtime Secret"),
          icon("dr_ddb", "dynamodb", "DynamoDB Lock\nSingleton + TTL"),
        ]),
        grid("dr_ctrl_grid", null, "DR Automation Control Plane", { cols: 3, gap: 18, pad: 14 }, [
          icon("dr_eb", "eventbridge_custom_event_bus_resource", "DR Event Bus\nprod-dr-dr-events"),
          icon("dr_sfn", "step_functions", "Step Functions\nprod-dr-orchestrator"),
          icon("dr_sqs", "sqs", "SQS DLQ\n14-day Retention"),
          icon("dr_lambda", "lambda", "7 DR Lambdas\nLock/Probe/Restore/Secret"),
          icon("dr_cfn", "cloudformation", "CloudFormation\nOn-Demand DR Stack"),
          icon("dr_sns", "sns", "SNS Notifications\nEmail + KMS"),
        ]),
      ]),
    ]),
  ]),
]);

renderTree(d, tree, [40, 90]);
d.title("NT533 — Low-Cost Multi-Region Disaster Recovery (Sydney -> Singapore)");

d.link("users", "r53", "DNS");
d.link("r53", "pri_pub_sub", "PRIMARY Active", { flow: true, badgePos: -0.55 });
d.link("r53", "dr_pub_sub", "SECONDARY Cutover", { dash: true, badgePos: -0.55 });
d.link("pri_pub_sub", "pri_app_sub", "HTTP :8080");
d.link("pri_app_sub", "pri_db_sub", "TLS :5432");
d.link("pri_ops_grid", "dr_standby_grid", "Backup 6h / ECR / Secret Sync", { dash: true });
d.link("pri_eb", "dr_eb", "ALARM Cross-Region", { dash: true });
d.link("dr_eb", "dr_sfn", "Start");
d.link("dr_ctrl_grid", "dr_vpc", "Provision + Scale", { flow: true });
d.link("dr_standby_grid", "dr_db_sub", "Restore RDS", { dash: true });
d.link("dr_pub_sub", "dr_app_sub", "HTTP :8080");
d.link("dr_app_sub", "dr_db_sub", "TLS :5432");

const res = d.validate();
console.log("VALIDATE:", JSON.stringify({ ok: res.ok, errors: res.errors, warnings: res.warnings, advice: res.audit.advice }));
writeFileSync(new URL("./NT533.drawio", import.meta.url), d.mxfile("NT533 Multi-Region DR"));

// Self-check tail (added by `drawio-ai scaffold`): one run = build + validate + render + issues.
import { execFileSync as __exec } from "node:child_process";
// `drawio-ai run` sets DRAWIO_AI_CLI, so this works even when drawio-ai is not on PATH
const __cli = (a) => process.env.DRAWIO_AI_CLI
  ? __exec(process.execPath, [process.env.DRAWIO_AI_CLI, ...a], { encoding: "utf8" })
  : __exec("drawio-ai", a, { encoding: "utf8" });
const __f = fileURLToPath(new URL("./NT533.drawio", import.meta.url));
try {
  console.log(__cli(["render", __f, "--check", "-o", __f + ".png"]).trim());
} catch (e) { console.error("RENDER-SKIPPED:", String(e.message).split("\n")[0]); }
