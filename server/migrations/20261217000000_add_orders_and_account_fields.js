exports.up = async (knex) => {
  await knex.schema.alterTable("users", (table) => {
    table.string("login", 30);
    table.string("surname", 30).notNullable().defaultTo("");
    table.string("patronymic", 30).notNullable().defaultTo("");
  });

  await knex.raw(`
    UPDATE users
    SET login = CASE
      WHEN role = 'admin' THEN 'admin'
      ELSE 'user-' || id::text
    END
    WHERE login IS NULL
  `);
  await knex.raw("ALTER TABLE users ALTER COLUMN login SET NOT NULL");
  await knex.raw(`
    ALTER TABLE users
    ADD CONSTRAINT users_login_unique UNIQUE (login),
    ADD CONSTRAINT users_login_format CHECK (login ~ '^[A-Za-z0-9-]{3,30}$')
  `);

  await knex.schema.alterTable("cars", (table) => {
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now()).index();
  });

  await knex.schema.createTable("vehicle_categories", (table) => {
    table.increments("id").primary();
    table.string("name", 40).notNullable().unique();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(`
    INSERT INTO vehicle_categories (name)
    SELECT DISTINCT body_type
    FROM cars
    WHERE body_type IS NOT NULL
    ON CONFLICT (name) DO NOTHING
  `);

  await knex.schema.createTable("car_orders", (table) => {
    table.increments("id").primary();
    table.integer("user_id").unsigned().notNullable()
      .references("id").inTable("users").onDelete("RESTRICT").index();
    table.integer("car_id").unsigned().nullable()
      .references("id").inTable("cars").onDelete("SET NULL");
    table.string("brand_name", 100).notNullable();
    table.string("car_name", 150).notNullable();
    table.integer("car_year").notNullable();
    table.decimal("purchase_price", 12, 2).notNullable();
    table.string("status", 20).notNullable().defaultTo("new").index();
    table.text("cancellation_reason");
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now()).index();
    table.timestamp("updated_at").notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(`
    CREATE UNIQUE INDEX car_orders_active_car_unique
    ON car_orders (car_id)
    WHERE car_id IS NOT NULL AND status IN ('new', 'confirmed')
  `);
  await knex.raw(`
    ALTER TABLE car_orders
    ADD CONSTRAINT car_orders_status_check
    CHECK (status IN ('new', 'confirmed', 'cancelled')),
    ADD CONSTRAINT car_orders_price_positive
    CHECK (purchase_price BETWEEN 1 AND 1000000000),
    ADD CONSTRAINT car_orders_year_reasonable
    CHECK (car_year BETWEEN 1886 AND 3000)
  `);
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists("car_orders");
  await knex.schema.dropTableIfExists("vehicle_categories");
  await knex.schema.alterTable("cars", (table) => {
    table.dropColumn("created_at");
  });
  await knex.schema.alterTable("users", (table) => {
    table.dropColumn("login");
    table.dropColumn("surname");
    table.dropColumn("patronymic");
  });
};
