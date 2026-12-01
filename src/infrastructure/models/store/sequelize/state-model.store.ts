import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from "sequelize";
import { sequelize } from "../../../config/sequelize.adapter";

class State extends Model<
  InferAttributes<State>,
  InferCreationAttributes<State>
> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare inegi_code: CreationOptional<string | null>;
}

State.init(
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      primaryKey: true,
      allowNull: false,
      autoIncrement: true,
    },
    inegi_code: { type: DataTypes.STRING(2), allowNull: true, defaultValue: null },
    name: { type: DataTypes.STRING(100), allowNull: false },
  },
  {
    sequelize,
    modelName: "State",
    tableName: "states",
    timestamps: true,
    underscored: true,
    indexes: [{ unique: true, fields: ["inegi_code"], name: "uq_states_inegi_code" }],
    // paranoid: true //* activa borrado lógico
  }
);

export default State;
