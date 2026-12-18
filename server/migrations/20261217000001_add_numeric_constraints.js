exports.up = async (knex) => {
  await knex.raw(`
    ALTER TABLE cars
    ADD CONSTRAINT cars_price_range CHECK (price BETWEEN 1 AND 1000000000),
    ADD CONSTRAINT cars_year_reasonable CHECK (year BETWEEN 1886 AND 3000),
    ADD CONSTRAINT cars_mileage_range CHECK (mileage BETWEEN 0 AND 2000000),
    ADD CONSTRAINT cars_engine_volume_range CHECK (engine_volume > 0 AND engine_volume <= 20),
    ADD CONSTRAINT cars_engine_power_range CHECK (engine_power BETWEEN 1 AND 3000),
    ADD CONSTRAINT cars_owners_count_range CHECK (owners_count BETWEEN 0 AND 50)
  `);
  await knex.raw(`
    ALTER TABLE purchases
    ADD CONSTRAINT purchases_price_range CHECK (purchase_price BETWEEN 1 AND 1000000000)
  `);
  await knex.raw(`
    ALTER TABLE reviews
    ADD CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    ALTER TABLE cars
    DROP CONSTRAINT cars_price_range,
    DROP CONSTRAINT cars_year_reasonable,
    DROP CONSTRAINT cars_mileage_range,
    DROP CONSTRAINT cars_engine_volume_range,
    DROP CONSTRAINT cars_engine_power_range,
    DROP CONSTRAINT cars_owners_count_range
  `);
  await knex.raw(`
    ALTER TABLE purchases
    DROP CONSTRAINT purchases_price_range
  `);
  await knex.raw(`
    ALTER TABLE reviews
    DROP CONSTRAINT reviews_rating_range
  `);
};
