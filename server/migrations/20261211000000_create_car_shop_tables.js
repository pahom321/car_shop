exports.up = async (knex) => {
  await knex.schema.createTable("brands", (table) => {
    table.increments("id").primary();
    table.string("name").notNullable().unique();
  });

  await knex.schema.createTable("cars", (table) => {
    table.increments("id").primary();
    table.integer("brand_id").unsigned().notNullable()
      .references("id").inTable("brands").onDelete("RESTRICT");
    table.string("name").notNullable();
    table.decimal("price", 12, 2).notNullable();
    table.integer("year").notNullable();
    table.integer("mileage").notNullable().defaultTo(0);
    table.string("fuel").notNullable();
    table.string("transmission").notNullable();
    table.string("image_url");
    table.text("description");
    table.boolean("is_available").notNullable().defaultTo(true);
    table.unique(["brand_id", "name", "year"]);
  });

  await knex.schema.createTable("requests", (table) => {
    table.increments("id").primary();
    table.integer("car_id").unsigned().nullable()
      .references("id").inTable("cars").onDelete("SET NULL");
    table.string("customer_name").notNullable();
    table.string("phone").notNullable();
    table.text("comment");
    table.string("status").notNullable().defaultTo("new");
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists("requests");
  await knex.schema.dropTableIfExists("cars");
  await knex.schema.dropTableIfExists("brands");
};
