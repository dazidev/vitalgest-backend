import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
  UUIDV4,
} from "sequelize";
import { sequelize } from "../../../config/sequelize.adapter";
import type Municipality from "./municipality-model.store";
import Pharmacy from "./pharmacy-model.store";

class Delegation extends Model<
  InferAttributes<Delegation>,
  InferCreationAttributes<Delegation>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare identifier: CreationOptional<string | null>;
  declare municipality_id: ForeignKey<Municipality["id"]>;
  declare municipality?: NonAttribute<Municipality>;
  declare pharmacy?: NonAttribute<Pharmacy>;
}

Delegation.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: UUIDV4,
      allowNull: false,
    },
    name: { type: DataTypes.STRING(255), allowNull: false },
    identifier: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    municipality_id: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      references: { model: "municipalities", key: "id" },
      onUpdate: "CASCADE", // actualiza si el padre cambia de id
      onDelete: "CASCADE", // impide eliminar al padre si tiene hijos
    },
  },
  {
    sequelize,
    modelName: "Delegation",
    tableName: "delegations",
    charset: "utf8mb4",
    collate: "utf8mb4_unicode_ci",
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ["municipality_id"], name: "idx_delegations_municipality" },
      {
        unique: true,
        fields: ["name"],
        name: "uq_delegations_name",
      },
    ],
    // paranoid: true //* activa borrado lógico
  }
);

export default Delegation;
