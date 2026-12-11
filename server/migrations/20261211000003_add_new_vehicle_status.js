exports.up = async (knex) => {
  await knex.schema.alterTable("cars", (table) => {
    table.boolean("is_new").notNullable().defaultTo(false);
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable("cars", (table) => {
    table.dropColumn("is_new");
  });
};
