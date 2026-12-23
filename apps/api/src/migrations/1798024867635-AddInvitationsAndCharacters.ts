import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvitationsAndCharacters1798024867635 implements MigrationInterface {
  name = 'AddInvitationsAndCharacters1798024867635';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "characters" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_id" uuid NOT NULL,
        "name" character varying(60) NOT NULL,
        "status" character varying(10) NOT NULL DEFAULT 'draft',
        "level" smallint NOT NULL DEFAULT '1',
        "species" jsonb,
        "class" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "characters_level_check" CHECK ("level" BETWEEN 1 AND 5),
        CONSTRAINT "characters_status_check" CHECK ("status" IN ('draft', 'active')),
        CONSTRAINT "characters_pkey" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(`CREATE INDEX "characters_owner_id_idx" ON "characters" ("owner_id")`);
    await queryRunner.query(
      `ALTER TABLE "characters" ADD CONSTRAINT "characters_owner_id_fkey"
        FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`ALTER TABLE "campaigns" ADD "invitation_code" character(11) NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "campaigns" ADD "invitation_created_at" TIMESTAMP WITH TIME ZONE NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "campaigns_invitation_code_key" ON "campaigns" ("invitation_code")`,
    );

    await queryRunner.query(`ALTER TABLE "campaign_members" ADD "character_id" uuid`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "campaign_members_character_id_key" ON "campaign_members" ("character_id")
        WHERE "character_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "campaign_members" ADD CONSTRAINT "campaign_members_character_id_fkey"
        FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "campaign_members" DROP COLUMN "character_id"`);
    await queryRunner.query(`ALTER TABLE "campaigns" DROP COLUMN "invitation_created_at"`);
    await queryRunner.query(`ALTER TABLE "campaigns" DROP COLUMN "invitation_code"`);
    await queryRunner.query(`DROP TABLE "characters"`);
  }
}
