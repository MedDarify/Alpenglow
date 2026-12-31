//! Mails that belong together.
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "threads")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    #[sea_orm(column_type = "Text")]
    pub subject: String,
    pub contact_id: Uuid,
    pub deal_id: Option<Uuid>,
    pub owner_id: Uuid,
    pub touched_at: DateTimeUtc,
    pub unread: bool,
    pub starred: bool,
    pub archived: bool,
    pub sleeps_on: Option<Date>,
    #[sea_orm(column_type = "Text")]
    pub later: Option<String>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
