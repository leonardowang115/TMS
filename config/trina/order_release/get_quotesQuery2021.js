actions.get_quotes2021 = function ($, namespace, request, response) {
  var rows = request.body.selectedRows
  var row = rows[0]
  var id = rows[0].order_release_gid
  var order_type = rows[0].order_release_type_gid
  if (_isNullOrEmpty(rows[0].equipment_group_gid)) {
    throw '车型不能为空'
  }
  var equipment_type = rows[0].equipment_group_gid.substring(6)
  var temp = $.queryService.select("rate_geoQuery")    //构建空query
    .eq('rate_geo_gid', 'omg_default')
    .findAll()
  var qualifiedRgLocalStandard1Query = temp   //国内大表格城市-城市
  var qualifiedRgLocalStandard1ComQuery = temp //国内大表格城市-城市(直销)
  var qualifiedRgLocalStandard1DisQuery = temp //国内大表格城市-城市(分销)
  var qualifiedRgLocalStandard2Query = temp  //国内大表格点-点
  var qualifiedRgLocalQuote1Query = temp  //国内招标
  var qualifiedRgLocalQuote2Query = temp //国内询价
  var qualifiedRgLocalQuote3Query = temp //国内按托招标
  var qualifiedRgOverseaInLandQuery = temp  //海外国内陆运标准费率
  var qualifiedRgOverseaHandlingQuery = temp //海外海运操作费
  var qualifiedRgOverseaQuote1Query = temp //海外海运招标
  var qualifiedRgOverseaQuote2Query = temp //海外海运询价
  var qualifiedRgOverseaQuote3Query = temp //海外海运约价
  var qualifiedRgOverseaLocalQuery = temp //海外国内陆运标准费率
  var qualifiedRgOverseaLocalQuery2 = temp //海外国内陆运标准费率


  // var Sql = "select (vpd.gmt_sysdate - sysdate) * (-24) gap from dual"
  // var List = $.getQueryService().getJdbcTemplate().queryForList(Sql)
  // var time_gap = List.get(0).get("gap")

  // line = $.jdbcTemplate.queryForList(linesql, [id])



  // print('----------------------------------------------------------------?')
  // print('--------request.body-----------------------------------------------??')
  // print (request.body)
  // print('----------------------------------------------------------------??')
  // print('-----selectedRows--------------------------------')
  // print (rows)
  // print('-----------------row------------------------------------------??')
  // print(row)
  // print('----------id--------------------------------------------------??')
  // print (id)
  // print('----------------------------------------------------------------??')

  //判断是否有shipmentID

  if (_isNullOrEmpty(id)) throw '未选中订单'
  if (_isNullOrEmpty(row.early_pickup_date)) throw '预计提货时间为空'
  // if (_isNullOrEmpty(row.late_delivery_date)) throw '预计交货时间为空'



  var order_by
  if (order_type == 'TRINA.国内组件' || order_type == 'TRINA.国内料件') {

    switch (row.equipment_group_gid) {
      case 'TRINA.4M2平板':
        order_by = 'attribute_number1'
        break;
      case 'TRINA.6M8平板':
        order_by = 'attribute_number2'
        break;
      case 'TRINA.9M6平板':
        order_by = 'attribute_number3'
        break;
      case 'TRINA.13M平板':
        order_by = 'attribute_number4'
        break;
      case 'TRINA.17M5平板':
        order_by = 'attribute_number5'
        break;
      case 'TRINA.13M厢车':
        order_by = 'attribute_number6'
        break;
      case 'TRINA.9M6厢车':
        order_by = 'attribute_number7'
        break;
      case 'TRINA.6M8厢车':
        order_by = 'attribute_number8'
        break;
      case 'TRINA.4M2厢车':
        order_by = 'attribute_number9'
        break;
      case 'TRINA.6M8飞翼':
        order_by = 'attribute_number10'
        break;
      case 'TRINA.9M6飞翼':
        order_by = 'attribute1'
        break;
      case 'TRINA.13M飞翼':
        order_by = 'attribute2'
        break;
      case 'TRINA.配载':
        order_by = 'attribute3'
        break;
      case 'TRINA.20GP':
        order_by = 'attribute4'
        break;
      case 'TRINA.13M75平板':
        order_by = 'attribute6'
        break;
      case 'TRINA.17M5飞翼':
        order_by = 'attribute4'
        break;
      case 'TRINA.17M5厢车':
        order_by = 'attribute7'
        break;
      case 'TRINA.16M5飞翼':
        order_by = 'attribute8'
        break;
      case 'TRINA.16M5厢车':
        order_by = 'attribute16'
    }
  }

  if (_isNullOrEmpty(order_by)) {
    order_by = 'attribute5'
  }


  function compare(property) {
    return function (a, b) {
      // if  ( isNaN(a[property]) || isNaN(b[property]) ){
      //   throw ('Unidentified Cost Values')
      // }

      var value1 = Number(a[property]);
      var value2 = Number(b[property]);
      if (value1 < value2) {
        return -1;
      } else if (value1 == value2) {
        return 0;
      } else {
        return 1;
      }
    }
  }


  //国内
  if (order_type == 'TRINA.国内组件' || order_type == 'TRINA.国内料件') {

    if (_isNullOrEmpty(row.source_location_gid__city) || _isNullOrEmpty(row.dest_location_gid__city)) {
      qualifiedRgLocalStandard1Query = temp
    } else {
      qualifiedRgLocalStandard1Query = $.queryService.select("rgLocalStandard1Query")
        .eq('x_lane_gid__source_city', row.source_location_gid__city)
        .eq('x_lane_gid__dest_city', row.dest_location_gid__city)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        .ge(order_by, '0')
        // .ge('expiration_date',row.late_delivery_date)
        .eq('attribute20', '国内大表格城市-城市')
        // .orderBy(order_by,true)    //有问题， 先排序后取top50了
        .find(0, 100)


      qualifiedRgLocalStandard1Query.sort(compare(order_by))
      // print ('****************************************************************************')
      //
      // qualifiedRgLocalStandard1Query.forEach(function(rows){
      //   print (row.insert_date)
      // })
      // print ('****************************************************************************')


      qualifiedRgLocalStandard1Query.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)

      })

      // 230202 gaoyang 增加直销分销tab页
      // 国内大表格城市-城市(直销)
      qualifiedRgLocalStandard1ComQuery = $.queryService.select("rgLocalStandard1Query")
        .eq('x_lane_gid__source_city', row.source_location_gid__city)
        .eq('x_lane_gid__dest_city', row.dest_location_gid__city)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        .ge(order_by, '0')
        .eq('attribute20', '国内大表格城市-城市')
        .eq('attribute16', '直销费率')
        .find(0, 100)
      // 国内大表格城市-城市(分销)
      qualifiedRgLocalStandard1DisQuery = $.queryService.select("rgLocalStandard1Query")
        .eq('x_lane_gid__source_city', row.source_location_gid__city)
        .eq('x_lane_gid__dest_city', row.dest_location_gid__city)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        .ge(order_by, '0')
        .eq('attribute20', '国内大表格城市-城市')
        .eq('attribute16', '分销费率')
        .find(0, 100)

      qualifiedRgLocalStandard1ComQuery.sort(compare(order_by))
      qualifiedRgLocalStandard1DisQuery.sort(compare(order_by))
      qualifiedRgLocalStandard1ComQuery.forEach(function (raterow) {
        raterow.order_release_gid = id
      })
      qualifiedRgLocalStandard1DisQuery.forEach(function (raterow) {
        raterow.order_release_gid = id
      })
    }


    qualifiedRgLocalStandard2Query = $.queryService.select("rgLocalStandard2Query")
      .eq('x_lane_gid__source_location_gid', row.source_location_gid)
      .eq('x_lane_gid__dest_location_gid', row.dest_location_gid)
      .eq('is_active', 'Y')
      .le('effective_date', row.early_pickup_date)
      .gt('expiration_date', row.early_pickup_date)
      .ge(order_by, '0')
      // .ge('expiration_date',row.late_delivery_date)
      .eq('attribute20', '国内大表格点-点')
      // .orderBy(order_by,true)
      .find(0, 100)

    qualifiedRgLocalStandard2Query.sort(compare(order_by))


    qualifiedRgLocalStandard2Query.forEach(function (raterow) {
      raterow.order_release_gid = id
      // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
      // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
    })

    qualifiedRgLocalQuote1Query = $.queryService.select("rgLocalQuote1Query")
      .eq('x_lane_gid__source_location_gid', row.source_location_gid)
      .eq('x_lane_gid__dest_location_gid', row.dest_location_gid)
      .eq('is_active', 'Y')
      .le('effective_date', row.early_pickup_date)
      .gt('expiration_date', row.early_pickup_date)
      /* if(order_by=='attribute9'){
      .contains(order_by,row.equipment_group_gid)
      }else{ */
      .ge(order_by, '0')
      // }

      // .ge('expiration_date',row.late_delivery_date)
      .eq('attribute20', '国内招标')
      // .orderBy(order_by,true)
      .find(0, 100)

    qualifiedRgLocalQuote1Query.sort(compare(order_by))



    qualifiedRgLocalQuote1Query.forEach(function (raterow) {
      raterow.order_release_gid = id
      // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
      // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
    })


    qualifiedRgLocalQuote2Query = $.queryService.select("rgLocalQuote2Query")
      .eq('x_lane_gid__source_location_gid', row.source_location_gid)
      .eq('x_lane_gid__dest_location_gid', row.dest_location_gid)
      .eq('is_active', 'Y')
      .le('effective_date', row.early_pickup_date)
      .gt('expiration_date', row.early_pickup_date)
      .ge(order_by, '0')
      // .ge('expiration_date',row.late_delivery_date)
      .eq('attribute20', '国内询价')
      // .orderBy(order_by,true)
      .find(0, 100)

    qualifiedRgLocalQuote2Query.sort(compare(order_by))

    qualifiedRgLocalQuote2Query.forEach(function (raterow) {
      raterow.order_release_gid = id
      // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
      // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)

    })

    qualifiedRgLocalQuote3Query = $.queryService.select("rgLocalQuote3Query")
      .le('effective_date', row.early_pickup_date)
      .gt('expiration_date', row.early_pickup_date)
      .eq('is_active', 'Y')
      .and('EXISTS (SELECT 0 FROM x_lane x_lane_gid'
        + ' WHERE x_lane_gid.SOURCE_LOCATION_GID =? AND x_lane_gid.x_lane_gid = rgLocalQuote3Query.x_lane_gid) '
        + ' or '
        + ' EXISTS (SELECT 0 FROM x_lane x_lane_gid WHERE x_lane_gid.SOURCE_CITY =? AND x_lane_gid.x_lane_gid =						 rgLocalQuote3Query.x_lane_gid)', ['x_lane_gid__source_location_gid', 'x_lane_gid__source_city'], [row.source_location_gid, row.source_location_gid__city])
      .and('EXISTS (SELECT 0 FROM x_lane x_lane_gid'
        + ' WHERE x_lane_gid.DEST_LOCATION_GID =? AND x_lane_gid.x_lane_gid = rgLocalQuote3Query.x_lane_gid) '
        + ' or '
        + ' EXISTS (SELECT 0 FROM x_lane x_lane_gid WHERE x_lane_gid.DEST_CITY =? AND x_lane_gid.x_lane_gid =						 rgLocalQuote3Query.x_lane_gid)', ['x_lane_gid__source_location_gid', 'x_lane_gid__source_city'], [row.dest_location_gid, row.dest_location_gid__city])

      // .ge('expiration_date',row.late_delivery_date)

      // .orderBy(order_by,true)
      .find(0, 100)



    qualifiedRgLocalQuote3Query.sort(compare(order_by))

    qualifiedRgLocalQuote3Query.forEach(function (raterow) {
      raterow.order_release_gid = id
      // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
      // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)

    })
  }


  //海外
  if (order_type == 'TRINA.海外组件' || order_type == 'TRINA.海外料件') {

    if (_isNullOrEmpty(row.port_of_load_location_gid) && equipment_type != 'AIR' && equipment_type != 'LCL') {

      qualifiedRgOverseaInLandQuery = $.queryService.select("rgOverseaQuote0Query")
        .eq('x_lane_gid__dest_location_gid', row.dest_location_gid)
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        .eq('is_active', 'Y')
        .eq('attribute20', '海外直达')
        .eq('attribute19', equipment_type)

        .and('EXISTS (SELECT 0 FROM x_lane x_lane_gid'
          + ' WHERE x_lane_gid.SOURCE_LOCATION_GID =? AND x_lane_gid.x_lane_gid = rgOverseaQuote0Query.x_lane_gid) '
          + ' or '
          + ' EXISTS (SELECT 0 FROM x_lane x_lane_gid WHERE x_lane_gid.SOURCE_CITY =? AND x_lane_gid.x_lane_gid =						 rgOverseaQuote0Query.x_lane_gid)', ['x_lane_gid__source_location_gid', 'x_lane_gid__source_city'], [row.source_location_gid, row.source_location_gid__city])
        .find(0, 100)

      qualifiedRgOverseaInLandQuery.forEach(function (qualifiedSeaRate) {
        qualifiedSeaRate.order_release_gid = id

      })
    }
    else if (equipment_type == 'AIR' || equipment_type == 'LCL') {
      qualifiedRgOverseaInLandQuery = $.queryService.select("rgOverseaQuote0Query")
        .eq('x_lane_gid__dest_location_gid', row.dest_location_gid)
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        .eq('is_active', 'Y')
        .eq('attribute20', '海外直达')
        .eq('attribute19', equipment_type)

        .find(0, 100)

      qualifiedRgOverseaInLandQuery.forEach(function (qualifiedSeaRate) {
        qualifiedSeaRate.order_release_gid = id

      })
    }


    if (!(_isNullOrEmpty(row.port_of_load_location_gid)) && !(_isNullOrEmpty(row.port_of_dis_location_gid))) {
      qualifiedRgOverseaQuote1Query = $.queryService.select("rgOverseaQuote1Query")
        .eq('x_lane_gid__source_location_gid', row.port_of_load_location_gid)
        .eq('x_lane_gid__dest_location_gid', row.port_of_dis_location_gid)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        // .ge('attribute_number1','0')
        // .ge('expiration_date',row.late_delivery_date)
        .eq('attribute20', '海外海运招标')
        .eq('attribute19', equipment_type)
        .find(0, 100)

      qualifiedRgOverseaQuote1Query.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)

      })

      qualifiedRgOverseaQuote2Query = $.queryService.select("rgOverseaQuote2Query")
        .eq('x_lane_gid__source_location_gid', row.port_of_load_location_gid)
        .eq('x_lane_gid__dest_location_gid', row.port_of_dis_location_gid)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .gt('expiration_date', row.early_pickup_date)
        // .ge('attribute_number1','0')
        // .ge('expiration_date',row.late_delivery_date)
        .eq('attribute20', '海外海运询价')
        .eq('attribute19', equipment_type)
        .find(0, 100)

      qualifiedRgOverseaQuote2Query.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
      })

      qualifiedRgOverseaQuote3Query = $.queryService.select("rgOverseaQuote3Query")
        .eq('x_lane_gid__source_location_gid', row.port_of_load_location_gid)
        .eq('x_lane_gid__dest_location_gid', row.port_of_dis_location_gid)
        .eq('is_active', 'Y')
        .le('effective_date', row.early_pickup_date)
        .ge('expiration_date', row.early_pickup_date)
        // .ge('attribute_number1','0')
        // .ge('expiration_date',row.late_delivery_date)
        .eq('attribute20', '海外海运约价')
        .eq('attribute19', equipment_type)
        .find(0, 100)

      qualifiedRgOverseaQuote3Query.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
      })

      //操作费取消界面选择，改为后续其他费用导入
      qualifiedRgOverseaHandlingQuery = $.queryService.select("rgOverseaHandlingQuery")
        .eq('x_lane_gid__source_location_gid', row.port_of_load_location_gid)
        .eq('x_lane_gid__dest_location_gid', row.port_of_dis_location_gid)
        .le('effective_date', row.early_pickup_date)
        .ge('expiration_date', row.early_pickup_date)
        // .ge('expiration_date',row.late_delivery_date)
        .eq('attribute20', '海外海运操作费')
        .eq('attribute19', equipment_type)
        .find(0, 50)

      qualifiedRgOverseaHandlingQuery.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
      })

      //202105添加国内陆运费用
      //根据始发地和始发港口
      qualifiedRgOverseaLocalQuery = $.queryService.select("rgOverseaLocalQuote")
        .eq('x_lane_gid__source_location_gid', row.source_location_gid)
        .eq('x_lane_gid__dest_location_gid', row.port_of_load_location_gid)
        .le('effective_date', row.early_pickup_date)
        .ge('expiration_date', row.early_pickup_date)
        .eq('attribute19', equipment_type)
        .find(0, 50)
      //根据始发地城市和始发港口
      qualifiedRgOverseaLocalQuery2 = $.queryService.select("rgOverseaLocalQuote")
        .eq('x_lane_gid__source_city', row.source_location_gid__city)
        .eq('x_lane_gid__dest_location_gid', row.port_of_load_location_gid)
        .le('effective_date', row.early_pickup_date)
        .ge('expiration_date', row.early_pickup_date)
        .eq('attribute19', equipment_type)
        .find(0, 50)
      //合并
      qualifiedRgOverseaLocalQuery.addAll(qualifiedRgOverseaLocalQuery2);

      qualifiedRgOverseaLocalQuery.forEach(function (raterow) {
        raterow.order_release_gid = id
        // raterow.otm_effective_date  =raterow.effective_date.plusHours(time_gap)
        // raterow.otm_expiration_date  =raterow.expiration_date.plusHours(time_gap)
      })

    }

  }


  var qualifiedRateCount = qualifiedRgLocalStandard1Query.size() + qualifiedRgLocalStandard2Query.size() + qualifiedRgLocalQuote1Query.size() + qualifiedRgLocalQuote2Query.size() + qualifiedRgOverseaInLandQuery.size() + qualifiedRgOverseaQuote1Query.size() + qualifiedRgOverseaQuote2Query.size() + qualifiedRgOverseaQuote3Query.size() + qualifiedRgOverseaHandlingQuery.size() + qualifiedRgLocalQuote3Query.size() + qualifiedRgLocalStandard1ComQuery.size() + qualifiedRgLocalStandard1DisQuery.size();

  var responseMessage = "查询到 " + "【" + qualifiedRateCount + "】 " + "条有效费率"
  response.message = responseMessage



  // print('----------------------------------------------------------------??')
  // print (row.source_location_gid)
  // print (row.dest_location_gid)
  // print('----------qualifiedRgLocalStandard1Query--------------------------------------------------??')
  // print (qualifiedRgLocalStandard1Query)
  // print('----------------------------------------------------------------??')
  // print('-----------------count-----------------------------------------??')
  // print(qualifiedRgLocalStandard1Query.size())

  response.code = 'dataset_set'
  response.data = common.createDataset(
    {
      name: 'order_releaseQueryPage2021',
      value: row //存放header上的信息
    },
    {
      name: 'rgLocalStandard1_search',
      value: {
        rows: qualifiedRgLocalStandard1Query
      }
    },
    // 230202 gaoyang 增加直销分销tab页
    {
      name: 'rgLocalStandard1_common_search',
      value: {
        rows: qualifiedRgLocalStandard1ComQuery
      }
    },
    {
      name: 'rgLocalStandard1_distribution_search',
      value: {
        rows: qualifiedRgLocalStandard1DisQuery
      }
    },
    {
      name: 'rgLocalStandard2_search',
      value: {
        rows: qualifiedRgLocalStandard2Query
      }
    },
    {
      name: 'rgLocalQuote3_search',
      value: {
        rows: qualifiedRgLocalQuote3Query
      }
    },
    {
      name: 'rgLocalQuote1_search',
      value: {
        rows: qualifiedRgLocalQuote1Query
      }
    },
    {
      name: 'rgLocalQuote2_search',
      value: {
        rows: qualifiedRgLocalQuote2Query
      }
    },
    {
      name: 'rgOverseaInLand_search',
      value: {
        rows: qualifiedRgOverseaInLandQuery
      }
    },
    {
      name: 'rgOverseaQuote1_search',
      value: {
        rows: qualifiedRgOverseaQuote1Query
      }
    },
    {
      name: 'rgOverseaQuote2_search',
      value: {
        rows: qualifiedRgOverseaQuote2Query
      }
    },
    {
      name: 'rgOverseaQuote3_search',
      value: {
        rows: qualifiedRgOverseaQuote3Query
      }
    }
    ,
    {
      name: 'rgOverseaHandling_search',
      value: {
        rows: qualifiedRgOverseaHandlingQuery
      }
    }
    ,
    {
      name: 'rgOverseaLocalQuote_search',
      value: {
        rows: qualifiedRgOverseaLocalQuery
      }
    }

  )


}

actions.get_quotes2021.namespace = 'order_releaseQuery'
actions.get_quotes2021.action = 'get_quotes2021'
