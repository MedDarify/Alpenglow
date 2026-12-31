//! A sale, from the first talk until it is won or lost.
use crate::core::kinds::{Source, Stage};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "deals")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub number: i32,
    #[sea_orm(column_type = "Text")]
    pub name: String,
    pub account_id: Uuid,
    pub contact_id: Uuid,
    pub owner_id: Uuid,
    pub source: Source,
    pub stage: Stage,
    pub reached: i32,
    pub cents: i64,
    pub closes_on: Date,
    pub closed_at: Option<DateTimeUtc>,
    #[sea_orm(column_type = "Text")]
    pub lost_why: Option<String>,
    pub made_at: DateTimeUtc,
    pub touched_at: DateTimeUtc,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
