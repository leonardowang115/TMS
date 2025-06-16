function logmsg(msg) {
    common.getLogger("**********batchFreshData.js**********").info(msg);
}

// insert into tri_bs_sign_data
//   (id,
//    execute_bu,
//    shipment_no,
//    sign_qty,
//    single_power,
//    insert_date,
//    insert_user,
//    domain_name)
//   select bs.id,
//          bs.shipment_no,
//          bs.execute_bu,
//          nvl(sum(ie.sign_qty), 0) as sign_qty,
//          NVL(bs.single_power,
//              (SELECT MAX(LINE.POWER)
//                 FROM TRI_TM_SHIPMENT_LINE LINE
//                WHERE LINE.shipment_no = BS.shipment_no)) as single_power,
//          bs.insert_date,
//          bs.insert_user,
//          bs.domain_name
//     from tri_tm_ie_shipmentstatus ie
//     left join tri_tm_shipment bs
//       on bs.shipment_no = ie.shipment_no
//    where bs.insert_date > sysdate - 167
//      and bs.order_type like '国内%'
//      and bs.execute_bu in ('CMBU', 'MMBU')
//    group by bs.id,
//             bs.shipment_no,
//             bs.execute_bu,
//             bs.single_power,
//             bs.insert_date,
//             bs.insert_user,
//             bs.domain_name;


//刷新CMBU/MMBU国内运单-签收总数量、签收总功率
tasks.updateCmbuOrMmbuInlandTotalSignData = function($, taskContext, args){
  logmsg("===============updateCmbuOrMmbuInlandTotalSignData==============start===========")
  var selectSql = "select * from tri_bs_sign_data";
  logmsg("===============updateSqlCmbu============" + updateSqlCmbu);
  var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);

  if (selectData.length > 0) {
    for (var i = 0; i < selectData.length; i++) {
      selectData[i].total_sign_qty = selectData[i].sign_qty;

      if (common.isNullOrEmpty(selectData[i].sign_qty) || common.isNullOrEmpty(selectData[i].single_power) || selectData[i].sign_qty == 0 || selectData[i].single_power == 0) {
        selectData[i].total_sign_power = 0;
      }else {
        selectData[i].total_sign_power = selectData[i].sign_qty*selectData[i].single_power;
      }
    }
    $.queryService.batchInsert("bs_sign_data", selectData);
  }

  //更新数据
  var updateSqlCmbu = "update tri_tm_shipment t set t.total_sign_qty = (select max(b.total_sign_qty) from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu), t.total_sign_power = (select max(b.total_sign_power) from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu) where t.shipment_no in (select b.shipment_no from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu) and t.execute_bu = 'CMBU'";
  logmsg("===============updateSqlCmbu============" + updateSqlCmbu);
  $.queryService.jdbcTemplate.update(updateSqlCmbu);

  var updateSqlMmbu = "update tri_tm_shipment t set t.total_sign_qty = (select max(b.total_sign_qty) from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu), t.total_sign_power = (select max(b.total_sign_power) from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu) where t.shipment_no in (select b.shipment_no from tri_bs_sign_data b where t.shipment_no = b.shipment_no and t.execute_bu = b.execute_bu) and t.execute_bu = 'MMBU'";
  logmsg("===============updateSqlMmbu============" + updateSqlMmbu);
  $.queryService.jdbcTemplate.update(updateSqlMmbu);

  logmsg("===============updateCmbuOrMmbuInlandTotalSignData===============end============")
}
