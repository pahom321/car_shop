exports.up = async (knex) => {
  await knex.schema.alterTable("cars", (table) => {
    table.string("body_type", 40).notNullable().defaultTo("Седан");
    table.decimal("engine_volume", 3, 1).notNullable().defaultTo(2);
    table.integer("engine_power").notNullable().defaultTo(150);
    table.string("drive_type", 30).notNullable().defaultTo("Передний");
    table.string("color", 50).notNullable().defaultTo("Серый");
    table.integer("owners_count").notNullable().defaultTo(1);
  });

  await knex.schema.createTable("purchases", (table) => {
    table.increments("id").primary();
    table.integer("user_id").unsigned().notNullable()
      .references("id").inTable("users").onDelete("RESTRICT");
    table.integer("car_id").unsigned().notNullable().unique()
      .references("id").inTable("cars").onDelete("RESTRICT");
    table.decimal("purchase_price", 12, 2).notNullable();
    table.timestamp("sold_at").notNullable().defaultTo(knex.fn.now()).index();
  });

  await knex.schema.createTable("reviews", (table) => {
    table.increments("id").primary();
    table.integer("purchase_id").unsigned().notNullable().unique()
      .references("id").inTable("purchases").onDelete("RESTRICT");
    table.integer("rating").notNullable();
    table.string("title", 120).notNullable();
    table.text("body").notNullable();
    table.string("status", 20).notNullable().defaultTo("pending").index();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("moderated_at");
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists("reviews");
  await knex.schema.dropTableIfExists("purchases");
  await knex.schema.alterTable("cars", (table) => {
    table.dropColumn("body_type");
    table.dropColumn("engine_volume");
    table.dropColumn("engine_power");
    table.dropColumn("drive_type");
    table.dropColumn("color");
    table.dropColumn("owners_count");
  });
};
