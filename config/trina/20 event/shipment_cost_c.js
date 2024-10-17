function logmsg(msg){
  common.getLogger("********shipment_cost_c.js********").info(msg)
}

eventHandlers.shipment_cost_cModelDeleteAfter = function ($, event) {
  var data = event.data.data;
  logmsg("========data==========" + data);
  var shipment_gid = data.shipment_gid;
  var update_sql = "update shipment ship set ship.attribute_currency1 = (select sum(cost) from shipment_cost sc where sc.shipment_gid = '"+ shipment_gid +"' and sc.cost != '0' and sc.cost_type = 'C') where ship.shipment_gid = '"+ shipment_gid +"'"
  logmsg("==========shipment_gid============" + shipment_gid);
  logmsg("==========update_sql============" + update_sql);
  $.queryService.jdbcTemplate.update(update_sql);
}
